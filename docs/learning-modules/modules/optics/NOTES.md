# The Impossible Lens · M09

Private review build for the host’s existing .optics container. Load style.css and call `await mount(root, ctx)` from index.mjs. Abort ctx.signal on unmount. All state is local to the mount. Switching steps preserves work. Reopening starts fresh.

## The Lens That Cannot Fit · 15.5

Try the 60, 90 and 80 cm rails with f = 20 cm. Move the lens, then choose **Check focus** or **No position works**. The answers are no solution, two positions (30 and 60 cm) and one (40 cm). For a 100 cm rail, check a miss to reveal exact positions between marks. **Prove** asks for the product bound and minimum distance.

At real focus, u + v = D and uv = fD. Since (u − v)² ≥ 0, fD ≤ D²/4. Hence D ≥ 4f, with equality at u = v = 2f. The transfer requires both 25 cm for a 1 m rail and the equality argument. The exact-position controls address the risk of mistaking slider precision for physical impossibility.

The thin paraxial lens has a 2 cm aperture and a 1 cm lamp. For screen distance s = D − u behind the lens, tip blur diameter is 2|1 − s/v| cm. At u = f the outgoing rays are parallel. At u < f, v is negative and only backward extensions meet. Heights are exaggerated, extreme rays clip, and off-scale images have direction labels. Use the readings for measurements.

## One Sheet of Film · 04.6

Choose **One exposure**, place the film and expose once. A new film independently draws a 10 or 15 cm lens and can repeat it. The ideal 12 mm parallel beam gives diameter 12|1 − d/f| mm. At 12 cm both spots span 2.4 mm. At 10 or 15 cm only one lens gives a point. The conclusion must follow from the evidence even if the hidden lens was guessed correctly.

A lucky placement can mask misunderstanding. The mirror transfer requires two 4 mm diameters at 16 cm and the explanation that the signed beam widths have opposite signs. Ignore aberrations, diffraction and detector obstruction.

## Evidence and checks

Supplied Foundation 1.6.0 cards 15.5 and 04.6 cite R8 and G5 for method, limits and distinguishing models. P1 informed prediction before explanation and G1 informed the change of representation. These are design references. No learner outcomes were measured.

Run `node --check index.mjs` and `node --test checks.mjs` here. Nine tests cover 149,526 whole-mark settings, exact roots, ray geometry, invalid inputs, transfer decisions, exposure locks, retries, resets and cleanup. The Node fixture exercises handlers only. Layout, keyboard and screen-reader behavior, theme contrast and host integration still need browser review.
