// Export the same deterministic triangle stream that WebGL draws.
const model = require("../walk.js");
const vertices = model();
process.stderr.write(vertices.length / 36 + " triangles\n");
process.stdout.write(Buffer.from(vertices.buffer,vertices.byteOffset,vertices.byteLength));
