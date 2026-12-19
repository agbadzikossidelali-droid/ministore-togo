/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-d90baac9'], (function (workbox) { 'use strict';

  self.skipWaiting();
  workbox.clientsClaim();
  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "pwa-maskable-512x512.png",
    "revision": "94c60b827509a5bffaf227780305e45d"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d3145d5f40fcddf9d3141708a70738cf"
  }, {
    "url": "pwa-192x192.png",
    "revision": "084123031409eda9020bd1e00012b738"
  }, {
    "url": "index.html",
    "revision": "49cd1e9c1fab2dcdf3786b8f10940b02"
  }, {
    "url": "favicon.ico",
    "revision": "e9ae537d9e18ce7a5620f24dcd91e0b8"
  }, {
    "url": "favicon-32x32.png",
    "revision": "9acffc1fd6b1e4a8bb81230e034cad4c"
  }, {
    "url": "favicon-16x16.png",
    "revision": "9defea216ced9b986f823051c47b8f40"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "e2f869bedb4184820af3d159a79af186"
  }, {
    "url": "assets/workbox-window.prod.es5-Bd17z0YL.js",
    "revision": null
  }, {
    "url": "assets/web-tVzFNKZK.js",
    "revision": null
  }, {
    "url": "assets/web-B8EttJ2G.js",
    "revision": null
  }, {
    "url": "assets/ministore-logo.png",
    "revision": null
  }, {
    "url": "assets/index-D_6ILjNB.css",
    "revision": null
  }, {
    "url": "assets/index-BEOYOfxT.js",
    "revision": null
  }, {
    "url": "assets/showcase/showcase-wax-fashion.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/showcase-togo-terroir.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/showcase-lome-electronics.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/prod-woven-basket.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/prod-wax-dress.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/prod-tech-earbuds.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/prod-tech-charger.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/prod-spices-pack.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/prod-plateau-honey.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/prod-leather-bag.jpg",
    "revision": null
  }, {
    "url": "assets/showcase/hero-togo-commerce.jpg",
    "revision": null
  }, {
    "url": "assets/aistudio/Logo_e-commerce_MiniStore_Togo_9b08be8e.png",
    "revision": null
  }, {
    "url": "assets/aistudio/Ic_ne__picerie_Africaine_Color_e_d16527dd.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "e2f869bedb4184820af3d159a79af186"
  }, {
    "url": "favicon-16x16.png",
    "revision": "9defea216ced9b986f823051c47b8f40"
  }, {
    "url": "favicon-32x32.png",
    "revision": "9acffc1fd6b1e4a8bb81230e034cad4c"
  }, {
    "url": "favicon.ico",
    "revision": "e9ae537d9e18ce7a5620f24dcd91e0b8"
  }, {
    "url": "pwa-192x192.png",
    "revision": "084123031409eda9020bd1e00012b738"
  }, {
    "url": "pwa-512x512.png",
    "revision": "d3145d5f40fcddf9d3141708a70738cf"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "94c60b827509a5bffaf227780305e45d"
  }, {
    "url": "assets/ministore-logo.png",
    "revision": "eef16dbe685969c2bca7f79e56e8aefd"
  }, {
    "url": "manifest.webmanifest",
    "revision": "e918e0b88a565bab4563bf0cfbbd4e37"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("/index.html"), {
    denylist: [/^\/api\//, /^\/manifest\.webmanifest$/]
  }));
  workbox.registerRoute(({
    url
  }) => url.pathname.startsWith("/api/") || url.hostname.endsWith("googleapis.com") || url.hostname.endsWith("firebaseapp.com") || url.hostname.endsWith("firebaseio.com"), new workbox.NetworkOnly(), 'GET');
  workbox.registerRoute(/^https:\/\/fonts\.(?:googleapis|gstatic)\.com\/.*/i, new workbox.StaleWhileRevalidate({
    "cacheName": "google-fonts-cache",
    plugins: [new workbox.ExpirationPlugin({
      maxEntries: 12,
      maxAgeSeconds: 7776000
    })]
  }), 'GET');

}));
