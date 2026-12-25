// ── MOVING STICKERS ───────────────────────────────────────────
// Any <img> with data-warp gets swapped for a canvas that bends the picture.
//   data-warp   "rows"  = slide thin rows left/right
//               "cols"  = slide thin columns up/down
//               "both"  = rows then columns, which looks like twisting
//   data-amp    how far it bends, in image pixels
//   data-speed  how fast
//   data-from / data-to   only bend part of it (0 to 1 across the image).
//               still at "from", full bend at "to". good for tails!
const STRIP = 2;    // strip thickness in image pixels
const calm  = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function makeWarp(img) {
    const { warp, amp = 10, speed = 1, from, to } = img.dataset;
    const w = img.naturalWidth, h = img.naturalHeight;
    const A = Number(amp), S = Number(speed);
    const pad = Math.ceil(A) + 2;               // room to bend into
    const W = w + pad * 2, H = h + pad * 2;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    canvas.className = img.className;
    if (img.alt) {
        canvas.setAttribute('role', 'img');
        canvas.setAttribute('aria-label', img.alt);
    } else {
        canvas.setAttribute('aria-hidden', 'true');
    }
    const ctx = canvas.getContext('2d');

    // clean copy with padding, plus a scratch layer for two-step warps
    const source = document.createElement('canvas');
    source.width = W; source.height = H;
    source.getContext('2d').drawImage(img, pad, pad);
    const scratch = document.createElement('canvas');
    scratch.width = W; scratch.height = H;
    const sctx = scratch.getContext('2d');

    // how much position p (0 to 1) is allowed to move
    const strength = p => {
        if (from === undefined) return 1;
        const r = (p - from) / (to - from);
        return Math.min(1, Math.max(0, r)) ** 1.6;
    };

    function rows(src, dst, t) {
        dst.clearRect(0, 0, W, H);
        for (let y = 0; y < H; y += STRIP) {
            const p = y / H;
            const dx = A * strength(p) * Math.sin(t * S - p * 5);
            dst.drawImage(src, 0, y, W, STRIP, dx, y, W, STRIP);
        }
    }
    function cols(src, dst, t) {
        dst.clearRect(0, 0, W, H);
        for (let x = 0; x < W; x += STRIP) {
            const p = x / W;
            const dy = A * strength(p) * Math.sin(t * S - p * 4);
            dst.drawImage(src, x, 0, STRIP, H, x, dy, STRIP, H);
        }
    }

    function draw(t) {
        if (warp === 'rows') rows(source, ctx, t);
        else if (warp === 'cols') cols(source, ctx, t);
        else { rows(source, sctx, t); cols(scratch, ctx, t * 0.8 + 1); }
    }

    draw(0);
    img.replaceWith(canvas);
    return { canvas, draw, visible: false };
}

const warps = [];
const onScreen = new IntersectionObserver(entries => {
    for (const entry of entries) {
        const item = warps.find(w => w.canvas === entry.target);
        if (item) item.visible = entry.isIntersecting;
    }
});

if (!calm) {
    document.querySelectorAll('img[data-warp]').forEach(img => {
        const start = () => {
            const item = makeWarp(img);
            warps.push(item);
            onScreen.observe(item.canvas);
        };
        if (img.complete && img.naturalWidth) start();
        else img.addEventListener('load', start, { once: true });
    });

    requestAnimationFrame(function frame(ms) {
        for (const w of warps) if (w.visible) w.draw(ms / 1000);
        requestAnimationFrame(frame);
    });
}
