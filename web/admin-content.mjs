import { z } from 'zod';
import { todayUTC } from './early.mjs';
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
export function contentActions(api, upload, progress, now = Date.now) {
  const db = async (id) =>
    requireValue(
      (await api('library')).entries.find((e) => e.id === id),
      404,
    );
  return {
    database: {
      target: () => ['library'],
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
          const source = await upload(slot, 'zip', false);
          requireValue(!source.used, 409);
          return { existing: null, source };
        }
        return old;
      },
      async apply({ action, id, upload: slot, ...fields }) {
        if (action === 'cards') return api('library/cards', 'POST');
        if (action === 'remove') return api('library/' + id, 'DELETE');
        if (action === 'edit') return api('library/' + id, 'PATCH', fields);
        // Each stage is recorded; a failure keeps the library id and the last stage reached. The upload is used once,
        // so a later preview cannot list the same ZIP twice. Staged bytes (library/incoming/) go after a day.
        const state = { stage: 'claimed' };
        const step = async (stage, failed, fn) => {
          try {
            const r = await fn();
            Object.assign(state, { stage });
            return r;
          } catch (e) {
            e.progress = { ...state, failed, reason: e.status || 503 };
            throw e;
          }
        };
        const bytes = await step('validated', 'read', () => upload(slot, 'zip', true));
        state.bytes = bytes.length;
        await progress({ ...state });
        const start = await step('started', 'start', () => api('library', 'POST', { size: bytes.length }));
        state.library = start.id;
        const path = 'library/' + start.id;
        await step('staged', 'staging', () => api(path + '/body', 'PUT', bytes, 'application/zip'));
        await progress({ ...state });
        return step('listed', 'listing', () => api(path + '/done', 'POST', fields));
      },
    },
    background: {
      target: () => ['backgrounds'],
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
        const sources = await Promise.all(a.uploads.map((slot) => upload(slot, 'picture', false)));
        requireValue(sources.every((x) => !x.used), 409);
        return { set, sources };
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
            // One record per upload: the stages it reached, its picture id, and on failure the reason and cleanup. A
            // picture whose thumbnail did not follow is removed (DELETE is idempotent); uploads are used once, so the
            // untouched ones can go in a new preview and a completed one cannot be added twice.
            const items = a.uploads.map((upload) => ({ upload, stages: [] }));
            const state = () => ({
              stage: 'pictures',
              processed: items.filter((i) => i.done).length,
              total: items.length,
              items,
            });
            for (const item of items) {
              try {
                const bytes = await upload(item.upload, 'picture', true);
                item.stages.push('read');
                const { w, h, pic, thumb } = await inspect('picture', bytes);
                item.stages.push('converted');
                item.picture = randomBytes(8).toString('hex');
                const picture = path + '/pictures/' + item.picture;
                item.result = await api(picture + '?w=' + w + '&h=' + h, 'PUT', pic, 'image/jpeg');
                item.stages.push('picture');
                await api(picture + '/thumb', 'PUT', thumb, 'image/jpeg');
                item.stages.push('thumbnail');
                item.done = true;
              } catch (e) {
                item.failed = { 0: 'read', 1: 'convert', 2: 'picture', 3: 'thumbnail' }[item.stages.length];
                item.reason = e.status || 503;
                if (item.picture)
                  item.cleanup = await api(path + '/pictures/' + item.picture, 'DELETE').then(
                    () => 'removed',
                    () => 'failed',
                  );
                e.progress = state();
                throw e;
              }
              await progress(state());
            }
            return { processed: items.length, results: items.map((i) => i.result), items };
          }
        }
      },
    },
    opening: {
      target: (a) => [a.kind === 'database' ? 'library' : 'early'],
      effect: 'Set a UTC opening day. Null opens access now (today, as the panel\'s Open now). Permanent Club Legend restrictions cannot change; a feature not released to Club Legends yet is released on the admin page (Early access) first.',
      schema: { kind: z.enum(['feature', 'database']), key: z.string().regex(/^[\w.-]{1,100}$/), day },
      async current(a) {
        if (a.kind === 'database') return db(id.parse(a.key));
        return requireValue(
          (await api('early')).features.find((f) => f.key === a.key && !f.only),
          403,
        );
      },
      // Null is the panel's Open now: today's UTC day for a database (admin.html setDay), null for a feature (the
      // server writes today). Both open now and stay listed as opened.
      // seen: what current() said when the change was asked for, so a change meanwhile is refused.
      apply: (a, seen) =>
        a.kind === 'database'
          ? api('library/' + a.key, 'PATCH', { early: a.day ?? todayUTC(now()) })
          : api('early', 'PUT', { key: a.key, day: a.day, was: { legends: seen.legends ?? null, everyone: seen.everyone ?? null } }),
    },
  };
}
