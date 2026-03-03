// ==UserScript==
// @name         No Doomscroll Reels/Shorts (Facebook + Instagram + YouTube)
// @namespace    noreels
// @version      0.7.0
// @description  Block reel/short switching on Facebook, Instagram, and YouTube.
// @match        https://www.facebook.com/*
// @match        https://m.facebook.com/*
// @match        https://www.instagram.com/*
// @match        https://www.youtube.com/*
// @match        https://m.youtube.com/*
// @run-at       document-start
// @grant        none
// ==/UserScript==

(function () {
  "use strict";

  const HOST = location.hostname;
  const isFacebook = HOST === "www.facebook.com" || HOST === "m.facebook.com" || HOST === "facebook.com";
  const isInstagram = HOST === "www.instagram.com" || HOST === "instagram.com";
  const isYouTube = HOST === "www.youtube.com" || HOST === "m.youtube.com" || HOST === "youtube.com";

  if (!isFacebook && !isInstagram && !isYouTube) return;

  let allowedReelId = null;
  let clickedReelId = null;
  let clickedReelAt = 0;
  let redirectInProgress = false;
  let lastUrl = location.href;
  let lastNonReelUrl = isInstagram
    ? "https://www.instagram.com/"
    : isYouTube
      ? "https://www.youtube.com/"
      : "https://www.facebook.com/";
  let touchStartY = null;
  let ytCleanupScheduled = false;

  function asUrl(raw) {
    try {
      return new URL(raw, location.origin);
    } catch {
      return null;
    }
  }

  function reelIdFromPath(pathname) {
    if (isFacebook) {
      const match = pathname.match(/^\/reel\/(\d+)/i);
      return match ? match[1] : null;
    }

    if (isInstagram) {
      const match = pathname.match(/^\/reel\/([^/?#]+)/i);
      return match ? match[1] : null;
    }

    if (isYouTube) {
      const match = pathname.match(/^\/shorts\/([^/?#]+)/i);
      return match ? match[1] : null;
    }

    return null;
  }

  function isSupportedHost(url) {
    if (!url) return false;
    if (isFacebook) return ["www.facebook.com", "m.facebook.com", "facebook.com"].includes(url.hostname);
    if (isInstagram) return ["www.instagram.com", "instagram.com"].includes(url.hostname);
    if (isYouTube) return ["www.youtube.com", "m.youtube.com", "youtube.com"].includes(url.hostname);
    return false;
  }

  function reelIdFromUrl(url) {
    if (!isSupportedHost(url)) return null;
    return reelIdFromPath(url.pathname);
  }

  function isReelUrl(url) {
    return Boolean(reelIdFromUrl(url));
  }

  function isAllowedReelUrl(url) {
    const id = reelIdFromUrl(url);
    return Boolean(id && allowedReelId && id === allowedReelId);
  }

  function isWatchingAllowedReel() {
    const current = asUrl(location.href);
    const currentReelId = current ? reelIdFromUrl(current) : null;
    return Boolean(currentReelId && allowedReelId && currentReelId === allowedReelId);
  }

  function hasRecentClickedReel(currentReelId) {
    return Boolean(currentReelId && clickedReelId === currentReelId && Date.now() - clickedReelAt < 3000);
  }

  function hidePlatformEntrypoints() {
    if (isFacebook) {
      const reelsNodes = document.querySelectorAll('[aria-label="Reels"]');
      for (const node of reelsNodes) {
        const container =
          node.closest('[role="navigation"]') ||
          node.closest("a") ||
          node.closest('[role="link"]') ||
          node;
        container.style.setProperty("display", "none", "important");
        container.style.setProperty("visibility", "hidden", "important");
        container.style.setProperty("pointer-events", "none", "important");
      }
      return;
    }

    if (isInstagram) {
      const reelsLinks = document.querySelectorAll('a[href^="/reels/"]');
      for (const link of reelsLinks) {
        const container = link.closest("li") || link;
        container.style.setProperty("display", "none", "important");
        container.style.setProperty("visibility", "hidden", "important");
        container.style.setProperty("pointer-events", "none", "important");
      }
      return;
    }

    if (isYouTube) {
      hideYouTubeShorts();
    }
  }

  function hideNode(node) {
    if (!node) return;
    node.style.setProperty("display", "none", "important");
    node.style.setProperty("visibility", "hidden", "important");
    node.style.setProperty("pointer-events", "none", "important");
  }

  function hideYouTubeShorts() {
    if (!isYouTube) return;

    const shortShelves = document.querySelectorAll(
      "ytd-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts], ytd-reel-item-renderer"
    );
    for (const node of shortShelves) hideNode(node);

    const shortCards = document.querySelectorAll(
      "ytm-shorts-lockup-view, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, grid-shelf-view-model"
    );
    for (const node of shortCards) hideNode(node);

    const directShortVideos = document.querySelectorAll('ytd-video-renderer a[href^="/shorts/"]');
    for (const link of directShortVideos) {
      hideNode(link.closest("ytd-video-renderer") || link);
    }

    const navShorts = document.querySelectorAll(
      'ytd-mini-guide-entry-renderer a[href^="/shorts/"], ytd-guide-entry-renderer a[href^="/shorts/"]'
    );
    for (const link of navShorts) {
      hideNode(link.closest("ytd-mini-guide-entry-renderer") || link.closest("ytd-guide-entry-renderer") || link);
    }
  }

  function scheduleYouTubeCleanup() {
    if (!isYouTube || ytCleanupScheduled) return;
    ytCleanupScheduled = true;
    requestAnimationFrame(() => {
      ytCleanupScheduled = false;
      hideYouTubeShorts();
      hideReelNavigationButtons();
    });
  }

  function shouldRunYouTubeCleanupFromMutations(mutations) {
    for (const mutation of mutations) {
      if (!mutation.addedNodes || mutation.addedNodes.length === 0) continue;
      for (const added of mutation.addedNodes) {
        if (!(added instanceof Element)) continue;
        if (
          added.matches(
            "ytm-shorts-lockup-view, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, grid-shelf-view-model, ytd-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts], ytd-reel-item-renderer"
          )
        ) {
          return true;
        }
        if (
          added.querySelector(
            'ytm-shorts-lockup-view, ytm-shorts-lockup-view-model, ytm-shorts-lockup-view-model-v2, ytd-reel-shelf-renderer, ytd-rich-shelf-renderer[is-shorts], ytd-reel-item-renderer, a[href^="/shorts/"]'
          )
        ) {
          return true;
        }
      }
    }
    return false;
  }

  function hideReelNavigationButtons() {
    if (isFacebook) {
      const controls = document.querySelectorAll('[aria-label="Next Card"], [aria-label="Previous Card"]');
      for (const control of controls) {
        const target = control.closest("button") || control;
        target.style.setProperty("display", "none", "important");
        target.style.setProperty("visibility", "hidden", "important");
        target.style.setProperty("pointer-events", "none", "important");
      }
      return;
    }

    if (isInstagram) {
      const controls = document.querySelectorAll(
        '[aria-label="Navigate to next reel"], [aria-label="Navigate to previous reel"]'
      );
      for (const control of controls) {
        const target = control.closest("button") || control;
        target.style.setProperty("display", "none", "important");
        target.style.setProperty("visibility", "hidden", "important");
        target.style.setProperty("pointer-events", "none", "important");
      }
      return;
    }

    if (isYouTube) {
      if (!location.pathname.startsWith("/shorts/")) return;
      const controls = document.querySelectorAll('[aria-label="Next video"], [aria-label="Previous video"]');
      for (const control of controls) {
        const target = control.closest("button") || control;
        target.style.setProperty("display", "none", "important");
        target.style.setProperty("visibility", "hidden", "important");
        target.style.setProperty("pointer-events", "none", "important");
      }
    }
  }

  function enforceCurrentLocation() {
    const current = asUrl(location.href);
    if (!current) return;

    const currentReelId = reelIdFromUrl(current);
    if (!currentReelId) {
      lastNonReelUrl = current.href;
      return;
    }

    if (!allowedReelId) {
      const canOpenInitialReel = isFacebook || isYouTube || hasRecentClickedReel(currentReelId);
      if (!canOpenInitialReel) {
        location.replace(lastNonReelUrl);
        return;
      }
      allowedReelId = currentReelId;
      return;
    }

    if (currentReelId !== allowedReelId && !redirectInProgress) {
      redirectInProgress = true;
      if (isInstagram) {
        location.replace(`https://www.instagram.com/reel/${allowedReelId}/`);
      } else if (isYouTube) {
        location.replace(`https://www.youtube.com/shorts/${allowedReelId}`);
      } else {
        location.replace(`https://www.facebook.com/reel/${allowedReelId}`);
      }
      setTimeout(() => {
        redirectInProgress = false;
      }, 800);
    }
  }

  function isNextPrevControl(target) {
    if (!target || !target.closest) return false;

    if (isFacebook) {
      return Boolean(target.closest('[aria-label="Next Card"], [aria-label="Previous Card"]'));
    }

    if (isInstagram) {
      return Boolean(
        target.closest('[aria-label="Navigate to next reel"], [aria-label="Navigate to previous reel"]')
      );
    }

    if (isYouTube) {
      return Boolean(target.closest('[aria-label="Next video"], [aria-label="Previous video"]'));
    }

    return false;
  }

  function interceptReelClicks(event) {
    if (isWatchingAllowedReel() && isNextPrevControl(event.target)) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }

    const anchor = event.target && event.target.closest ? event.target.closest("a[href]") : null;
    if (!anchor) return;

    const href = anchor.getAttribute("href");
    if (!href) return;

    const targetUrl = asUrl(href);
    if (!isReelUrl(targetUrl)) return;

    const targetReelId = reelIdFromUrl(targetUrl);
    if (targetReelId) {
      clickedReelId = targetReelId;
      clickedReelAt = Date.now();
    }

    if (isAllowedReelUrl(targetUrl)) return;

    if (isWatchingAllowedReel()) {
      event.preventDefault();
      event.stopPropagation();
    }
  }

  function blockScrollNavigation(event) {
    if (!isWatchingAllowedReel()) return;
    event.preventDefault();
  }

  function blockKeyboardNavigation(event) {
    if (!isWatchingAllowedReel()) return;

    const blockedKeys = new Set([
      "ArrowDown",
      "ArrowUp",
      "PageDown",
      "PageUp",
      " ",
      "Spacebar",
      "j",
      "k",
    ]);

    if (!blockedKeys.has(event.key)) return;
    event.preventDefault();
    event.stopPropagation();
  }

  function onTouchStart(event) {
    if (!isWatchingAllowedReel()) return;
    const touch = event.touches && event.touches[0];
    touchStartY = touch ? touch.clientY : null;
  }

  function onTouchMove(event) {
    if (!isWatchingAllowedReel()) return;
    if (touchStartY === null) return;
    const touch = event.touches && event.touches[0];
    if (!touch) return;

    const deltaY = Math.abs(touch.clientY - touchStartY);
    if (deltaY < 8) return;
    event.preventDefault();
  }

  function watchLocationChanges() {
    const originalPushState = history.pushState;
    const originalReplaceState = history.replaceState;

    history.pushState = function pushStateWrapped(...args) {
      const result = originalPushState.apply(this, args);
      queueMicrotask(enforceCurrentLocation);
      return result;
    };

    history.replaceState = function replaceStateWrapped(...args) {
      const result = originalReplaceState.apply(this, args);
      queueMicrotask(enforceCurrentLocation);
      return result;
    };

    window.addEventListener("popstate", enforceCurrentLocation, true);

    setInterval(() => {
      if (location.href !== lastUrl) {
        lastUrl = location.href;
        enforceCurrentLocation();
      }
      if (isYouTube) {
        if (location.pathname.startsWith("/shorts/")) {
          hideReelNavigationButtons();
        }
      } else {
        hidePlatformEntrypoints();
        hideReelNavigationButtons();
      }
    }, 1000);
  }

  document.addEventListener("click", interceptReelClicks, true);
  window.addEventListener("wheel", blockScrollNavigation, { capture: true, passive: false });
  window.addEventListener("keydown", blockKeyboardNavigation, true);
  window.addEventListener("touchstart", onTouchStart, { capture: true, passive: true });
  window.addEventListener("touchmove", onTouchMove, { capture: true, passive: false });

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      () => {
        enforceCurrentLocation();
        if (isYouTube) {
          scheduleYouTubeCleanup();
        } else {
          hidePlatformEntrypoints();
          hideReelNavigationButtons();
        }
      },
      { once: true }
    );
  } else {
    enforceCurrentLocation();
    if (isYouTube) {
      scheduleYouTubeCleanup();
    } else {
      hidePlatformEntrypoints();
      hideReelNavigationButtons();
    }
  }

  if (isYouTube && document.documentElement) {
    const observer = new MutationObserver((mutations) => {
      if (shouldRunYouTubeCleanupFromMutations(mutations)) {
        scheduleYouTubeCleanup();
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  watchLocationChanges();
})();
