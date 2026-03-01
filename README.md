# NoReels (Facebook + Instagram + YouTube)

This script keeps Facebook, Instagram, and YouTube usable while reducing reel/short doom-scrolling:

- Reels/shorts entry points in feed/navigation are hidden.
- Instagram reel opening is allowed only when it came from a real reel link click.
- Facebook reels and YouTube shorts can be opened directly by URL.
- Switching to other reels is blocked silently.
- Blocking covers scroll, swipe, keyboard navigation, and next/previous reel controls.
- Next/previous navigation buttons are hidden.
- If the app still navigates to another reel URL, it redirects back.

## Install (Tampermonkey)

1. Install the Tampermonkey browser extension.
2. Create a new userscript.
3. Paste the contents of `no-doomscroll.user.js`.
4. Save and make sure the script is enabled.

## How To Use (Tampermonkey)

1. Open Tampermonkey Dashboard.
2. Open the `no-doomscroll.user.js` script and confirm it is enabled.
3. In browser tabs, open or refresh:
   - `https://www.facebook.com/`
   - `https://www.instagram.com/`
   - `https://www.youtube.com/`
4. Test behavior:
   - Facebook reels: direct reel URL opens, but reel switching is blocked.
   - Instagram reels: opening reel requires a real reel-link click, then switching is blocked.
   - YouTube shorts: on `/shorts/...` next/previous + scroll switching is blocked, and shorts blocks on main/search pages are hidden.
5. If changes do not apply, hard refresh the page (`Cmd/Ctrl+Shift+R`) and check Tampermonkey has site access enabled.

## Update Script

1. Replace script contents in Tampermonkey with the latest `no-doomscroll.user.js`.
2. Save.
3. Hard refresh affected tabs.

## File

- `no-doomscroll.user.js`

## Notes

- Supports Facebook, Instagram, and YouTube Shorts.
- The script does not inject UI or visual notices.
- Facebook/Instagram/YouTube markup changes often, so selectors may need updates over time.
