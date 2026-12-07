// The floating cards over the game, one at a time (web/README.md, "Cards and toasts"): the statistics' question
// (#consent), the account's statistics notice (#stats-notice), the monthly draw's card (#draw-card) and the move card
// (#move-card). Each module shows its card as before (hidden off); this shows only one of those that want to show, in the
// order they asked, and holds the others (class card-wait) until it closes. All of them wait while held() says so: before
// the game runs, while What's new is open, while the tour runs. A card marked data-now shows even then (a move of the
// saves the player started, or an address where the game no longer runs). On a phone two cards in a corner each
// covered the other.
export function mountCards({ ids, held = () => false, onIdle = () => {}, doc = document } = {}) {
  const cards = ids.map((id) => doc.getElementById(id)).filter(Boolean);
  let order = [], shown = null;
  function apply() {
    const want = cards.filter((c) => !c.hidden);
    order = order.filter((c) => want.includes(c));
    for (const c of want) if (!order.includes(c)) order.push(c);
    const hold = held();
    const may = (c) => !hold || c.dataset.now === '1';
    const was = shown;
    shown = shown && order.includes(shown) && may(shown) ? shown : order.find(may) ?? null;
    for (const c of cards) c.classList.toggle('card-wait', c !== shown);
    if (was && !shown) onIdle();
  }
  const watch = new MutationObserver(apply);
  for (const c of cards) watch.observe(c, { attributes: true, attributeFilter: ['hidden', 'data-now'] });
  apply();
  return {
    refresh: apply,
    // A card is on the screen now.
    get busy() { apply(); return Boolean(shown); },
  };
}
