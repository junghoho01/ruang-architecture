# Ruang — Architecture & Interiors

A self-initiated web design study for a fictional Kuala Lumpur practice. All project names, dates and design narratives are illustrative. The WhatsApp link is for Xthink design enquiries.

The opening view pairs an architectural photograph with a two-line headline. The project switcher stays in place as the images change. Visitors can open a project directly from the cover or browse the complete index below.

Open index.html in a browser. The site uses HTML, CSS and vanilla JavaScript with local images and system fonts. No build step or dependencies.

## Photography

Photos are used under the [Unsplash License](https://unsplash.com/license). They illustrate the concept and do not depict commissions by Ruang.

- [courtyard](https://images.unsplash.com/photo-1600607687920-4e2a09cf159d)
- [arc](https://images.unsplash.com/photo-1518005020951-eccb494ad742)
- [studio](https://images.unsplash.com/photo-1487958449943-2429e8be8625)
- [canopy](https://images.unsplash.com/photo-1600585154340-be6161a56a0c)

The three perspective studies are custom SVG illustrations using the same aspect ratios as the photographs. The comparison slider supports dragging and arrow keys. Reduced motion disables the scroll-driven reveal while leaving manual comparison available. Both the English page and the Simplified Chinese page at `zh/` use the same illustrations and interaction code.

The second section is an original 3D interpretation of Canopy House, not a measured reconstruction. The WebGL 2 model, camera path and sunlight pass live in walk.js. Its four stops also work with reduced motion. Browsers without WebGL use local stills rendered from the model.
