import { z } from 'zod';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { randomBytes } from 'node:crypto';
import { MAX_LIBRARY_ZIP, entryFields, FIRST_SEASON, LAST_SEASON, CARDS_AT_ONCE } from './library.mjs';
import { MAX_SETS_PICTURE, MAX_SET_PICTURES, MAX_THUMB } from './backgrounds.mjs';
import { inspectSetZip } from './cloud.mjs';

const requireValue = (v, status = 400) => {
  if (!v) throw Object.assign(Error('invalid content'), { status });
  return v;
};
export const limits = { zip: MAX_LIBRARY_ZIP, picture: MAX_SETS_PICTURE };
export async function inspect(kind, bytes) {
  if (kind === 'zip') return requireValue(!inspectSetZip(bytes).why, 422);
  // Restrict native decoding to JPEG, PNG and WebP, never paths or URLs.
  const webp = bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP';
  requireValue(
    webp ||
      bytes.subarray(0, 3).toString('hex') === 'ffd8ff' ||
      bytes.subarray(0, 8).toString('hex') === '89504e470d0a1a0a',
    422,
  );
  const image = await loadImage(bytes).catch(() => null);
  requireValue(image && image.width && image.height && image.width * image.height <= 40000000, 422);
  const scale = Math.min(1, 2560 / image.width),
    w = Math.round(image.width * scale),
    h = Math.round(image.height * scale);
  requireValue(w && h && h <= 4000, 422);
  const big = createCanvas(w, h),
    small = createCanvas(240, 150);
  big.getContext('2d').drawImage(image, 0, 0, w, h);
  const cover = Math.max(240 / image.width, 150 / image.height),
    cw = 240 / cover,
    ch = 150 / cover;
  small.getContext('2d').drawImage(image, (image.width - cw) / 2, (image.height - ch) / 2, cw, ch, 0, 0, 240, 150);
  const pic = await big.encode('jpeg', 88),
    thumb = await small.encode('jpeg', 85);
  requireValue(pic.length <= MAX_SETS_PICTURE && thumb.length <= MAX_THUMB, 413);
  return { pic, thumb, w, h };
}
const id = z.string().regex(/^[a-f0-9]{16}$/),
  name = z.string().trim().min(1).max(60);
const day = z.iso.date().nullable(),
  file = z.string().regex(/^[\w-]{43}$/);
function restrict(a, allowed) {
  requireValue(Object.keys(a).every((k) => k === 'action' || allowed.includes(k)));
}
export function contentActions(api, upload, progress) {
  const db = async (id) =>
    requireValue(
      (await api('library')).entries.find((e) => e.id === id),
      404,
    );
  return {
    database: {
      effect:
        'Add a validated ZIP, edit metadata, permanently remove a database, or process the next batch of missing cards.',
      schema: {
        action: z.enum(['add', 'edit', 'remove', 'cards']),
        id: id.optional(),
        name: name.optional(),
        season: z.int().min(FIRST_SEASON).max(LAST_SEASON).optional(),
        note: z.string().max(500).optional(),
        early: day.optional(),
        upload: file.optional(),
      },
      async current({ action, id, upload: slot, ...fields }) {
        const params = { ...fields, ...(id ? { id } : {}), ...(slot ? { upload: slot } : {}) };
        restrict(
          params,
          {
            add: ['name', 'note', 'early', 'season', 'upload'],
            edit: ['id', 'name', 'note', 'season', 'early'],
            remove: ['id'],
            cards: [],
          }[action],
        );
        if (action === 'cards') return { batchLimit: CARDS_AT_ONCE, targets: (await api('library')).cardTargets };
        if (action === 'edit') requireValue(Object.keys(fields).length);
        const old = action === 'add' ? null : await db(id);
        if (action !== 'remove') requireValue(!entryFields({ ...old, ...fields }).why);
        if (action === 'add') {
          requireValue('early' in fields);
          return { existing: null, source: await upload(slot, 'zip', false) };
        }
        return old;
      },
      async apply({ action, id, upload: slot, ...fields }) {
        if (action === 'cards') return api('library/cards', 'POST');
        if (action === 'remove') return api('library/' + id, 'DELETE');
        if (action === 'edit') return api('library/' + id, 'PATCH', fields);
        const bytes = await upload(slot, 'zip', true);
        await progress({ stage: 'validated', bytes: bytes.length });
        const start = await api('library', 'POST', { size: bytes.length });
        const path = 'library/' + start.id;
        await api(path + '/body', 'PUT', bytes, 'application/zip');
        await progress({ stage: 'processing', bytes: bytes.length });
        return api(path + '/done', 'POST', fields);
      },
    },
    background: {
      effect: 'Change a background set. Published changes are visible immediately. Deletions remove stored pictures.',
      schema: {
        action: z.enum(['create', 'rename', 'upload', 'publish', 'unpublish', 'remove_picture', 'delete']),
        id: id.optional(),
        name: name.optional(),
        picture: id.optional(),
        uploads: z.array(file).min(1).max(MAX_SET_PICTURES).optional(),
      },
      async current(a) {
        restrict(
          a,
          {
            create: ['name'],
            rename: ['id', 'name'],
            upload: ['id', 'uploads'],
            delete: ['id'],
            publish: ['id'],
            unpublish: ['id'],
            remove_picture: ['id', 'picture'],
          }[a.action],
        );
        if (['create', 'rename'].includes(a.action)) requireValue(a.name);
        if (a.action === 'create') return null;
        const set = requireValue(
          (await api('backgrounds')).sets.find((s) => s.id === a.id),
          404,
        );
        if (a.action === 'remove_picture') requireValue(set.pictures.some((p) => p.id === a.picture));
        if (a.action !== 'upload') return set;
        requireValue(
          a.uploads &&
            a.uploads.length + set.pictures.length <= MAX_SET_PICTURES &&
            new Set(a.uploads).size === a.uploads.length,
        );
        return { set, sources: await Promise.all(a.uploads.map((slot) => upload(slot, 'picture', false))) };
      },
      async apply(a) {
        const path = 'backgrounds/' + a.id;
        switch (a.action) {
          case 'create':
            return api('backgrounds', 'POST', { name: a.name });
          case 'rename':
            return api(path, 'PATCH', { name: a.name });
          case 'publish':
          case 'unpublish':
            return api(path, 'PATCH', { published: a.action === 'publish' });
          case 'delete':
            return api(path, 'DELETE');
          case 'remove_picture':
            return api(path + '/pictures/' + a.picture, 'DELETE');
          case 'upload': {
            const results = [];
            for (const slot of a.uploads) {
              const { w, h, pic, thumb } = await inspect('picture', await upload(slot, 'picture', true));
              const picture = path + '/pictures/' + randomBytes(8).toString('hex');
              results.push(await api(picture + '?w=' + w + '&h=' + h, 'PUT', pic, 'image/jpeg'));
              await api(picture + '/thumb', 'PUT', thumb, 'image/jpeg');
              await progress({ stage: 'pictures', processed: results.length, total: a.uploads.length });
            }
            return { processed: results.length, results };
          }
        }
      },
    },
    opening: {
      effect: 'Set a UTC opening day. Null opens access immediately. Permanent Club Legend restrictions cannot change.',
      schema: { kind: z.enum(['feature', 'database']), key: z.string().regex(/^[\w.-]{1,100}$/), day },
      async current(a) {
        if (a.kind === 'database') return db(id.parse(a.key));
        return requireValue(
          (await api('early')).features.find((f) => f.key === a.key && !f.legends),
          403,
        );
      },
      apply: (a) =>
        a.kind === 'database'
          ? api('library/' + a.key, 'PATCH', { early: a.day })
          : api('early', 'PUT', { key: a.key, day: a.day }),
    },
  };
}
