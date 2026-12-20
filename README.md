# Ruang — Architecture & Interiors

A self-initiated web design study for a fictional Kuala Lumpur practice. All project names, dates and design narratives are illustrative. The WhatsApp link is for Xthink design enquiries.

The opening view pairs an architectural photograph with a two-line headline. The project switcher stays in place as the images change. Visitors can open a project directly from the cover or browse the complete index below.

Serve this directory over HTTP (for example, `python3 -m http.server 8000 --bind 127.0.0.1`) and visit `http://127.0.0.1:8000/` for WebGL texture and worker support. The site uses HTML, CSS and vanilla JavaScript with local images and system fonts. No build step or dependencies.

## Photography

Photos are used under the [Unsplash License](https://unsplash.com/license). They illustrate the concept and do not depict commissions by Ruang.

- [courtyard](https://images.unsplash.com/photo-1600607687920-4e2a09cf159d)
- [arc](https://images.unsplash.com/photo-1518005020951-eccb494ad742)
- [studio](https://images.unsplash.com/photo-1487958449943-2429e8be8625)
- [canopy](https://images.unsplash.com/photo-1600585154340-be6161a56a0c)

The three perspective studies are custom SVG illustrations using the same aspect ratios as the photographs. The comparison slider supports dragging and arrow keys. Reduced motion disables the scroll-driven reveal while leaving manual comparison available. Both the English page and the Simplified Chinese page at `zh/` use the same illustrations and interaction code.

The second section is an original 3D interpretation of Canopy House, not a measured reconstruction. The WebGL 2 model, camera path and dusk material shaders live in walk.js. Its four stops also work with reduced motion. Browsers without WebGL use local stills rendered from the model.

## Rebuilding the static lighting

The shipped atlas is ready to use. Geometry changes require rebaking it because the rectangles follow the mesh layout. Run from this repository with Node, a C++17 compiler and cwebp installed.

```sh
build=$(mktemp -d)
node tools/mesh.cjs > "$build/house.mesh"
c++ -O3 -std=c++17 -pthread tools/bake.cpp -o "$build/bake"
"$build/bake" < "$build/house.mesh" > "$build/dusk.ppm"
cwebp -q 94 "$build/dusk.ppm" -o dusk.webp
```

Recapture the four fallback views at the numbered stops with reduced motion enabled after changing the design.
