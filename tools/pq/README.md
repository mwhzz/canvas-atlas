# js/pq.js

ML-KEM-768 with X25519, ML-DSA-65 and SLH-DSA-SHA2-192s, from `@noble/post-quantum` 0.8.1 (with `@noble/curves` 2.5.2 and `@noble/hashes` 2.5.1, all MIT).
The library was checked by its own maker, not by an outside auditor. `tests/keys.cjs` compares its results with OpenSSL.

To make it again, in an empty folder:

    npm install --ignore-scripts @noble/post-quantum@0.8.1 rolldown@1.2.16
    npm audit signatures
    npx rolldown entry.js --format iife --name dossierPQ --minify --file pq.js

then put the comment of the first line of `js/pq.js` in front.
