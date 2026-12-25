// Shown in place of the game when the browser can't draw 3D (WebGL is off or out of reach),
// with what to do about it. Styled here: the menus aren't set up yet when this happens.
function steps() {
    const ua = navigator.userAgent;
    const touch = /Android|iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1);
    if (touch) return ['Close your other tabs and apps', 'Update your browser', 'Restart your phone or tablet'];
    if (/Firefox\//.test(ua)) return ['Open Settings, then General, and find Performance', 'Untick "Use recommended performance settings"', 'Tick "Use hardware acceleration when available"', 'Quit Firefox and open it again'];
    if (/Edg\//.test(ua)) return ['Type edge://settings/system in the address bar', 'Turn on "Use graphics acceleration when available"', 'Quit Edge and open it again'];
    if (/Chrome\//.test(ua)) return ['Update your browser', 'Type chrome://settings/system in the address bar', 'Turn on "Use graphics acceleration when available"', 'Quit the browser and open it again'];
    return ['Update your browser', 'Quit it and open it again', 'Or try Chrome or Firefox'];
}

export function showNo3d() {
    const box = document.createElement('div');
    box.id = 'no3d';
    box.setAttribute('role', 'alert');
    box.style.cssText = 'position:fixed;inset:0;z-index:100000;overflow:auto;display:flex;background:#8D4645;padding:16px;box-sizing:border-box;font-family:Fredoka,sans-serif;font-weight:500;';
    const card = document.createElement('div');
    card.style.cssText = 'margin:auto;max-width:460px;background:#f7e3b0;color:#4a2423;border:4px solid #4a2423;border-radius:14px;padding:18px 22px;font-size:16px;line-height:1.4;user-select:text;-webkit-user-select:text;';
    const add = (tag, text, parent = card) => {
        const el = document.createElement(tag);
        el.textContent = text;
        parent.appendChild(el);
        return el;
    };
    add('h2', "Your browser can't draw 3D right now").style.cssText = 'margin:0 0 8px;font-size:22px;';
    add('p', 'Corginite Crisis needs 3D graphics (WebGL). To switch it back on:').style.margin = '0 0 8px';
    const list = add('ol', '');
    list.style.cssText = 'margin:0 0 14px;padding-left:22px;';
    for (const s of steps()) add('li', s, list);
    const retry = add('button', 'TRY AGAIN');
    retry.style.cssText = 'font:inherit;font-weight:700;background:#3f8577;color:#fff;border:3px solid #4a2423;border-radius:10px;padding:8px 18px;cursor:pointer;touch-action:manipulation;';
    retry.onclick = () => location.reload();
    box.appendChild(card);
    document.body.appendChild(box);
}
