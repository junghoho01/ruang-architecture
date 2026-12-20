// Canopy House. A conceptual, metre-scale model. +Y is up, the entrance faces +Z.
(() => {
  if (typeof document === "undefined") {
    if (typeof module !== "undefined") module.exports = model;
    else {
      const mesh = model();
      self.postMessage(mesh, [mesh.buffer]);
      self.close();
    }
    return;
  }
  const scriptURL = document.currentScript.src;
  const section = document.querySelector("#walk");
  const lighting = new Image();
  lighting.src = new URL("dusk.webp", scriptURL);
  const view = section.querySelector(".view");
  const canvas = view.querySelector("canvas");
  const stops = [...view.querySelectorAll("[data-stop]")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let render, progress = 0, active = -1, pending = false, visible = false;

  let fallback = false;
  let mesh, worker;
  // Build geometry away from scrolling and transfer the buffer without copying.
  function prepare() {
    if (mesh || worker || render || fallback) return;
    try {
      worker = new Worker(scriptURL);
      worker.onmessage = e => {
        mesh = e.data;
        worker = null;
        request();
      };
      worker.onerror = () => {
        worker.terminate();
        worker = null;
        mesh = model();
        request();
      };
    } catch {
      mesh = model();
    }
  }
  const warmup = new IntersectionObserver(([entry]) => {
    if (entry.isIntersecting) {
      warmup.disconnect();
      prepare();
    }
  }, {rootMargin:"180% 0px"});
  warmup.observe(section);

  let frameTime = 0;

  function draw(now) {
    pending = false;
    if (!visible) return;
    if (!still.matches && !fallback) {
      const bounds = section.getBoundingClientRect();
      const target = Math.max(0, Math.min(1, -bounds.top / Math.max(1,bounds.height - view.offsetHeight)));
      const dt = now - frameTime;
      frameTime = now;
      // Dampen coarse wheel ticks while keeping direct jumps and reverse scroll responsive.
      if (dt > 150 || Math.abs(target-progress) < .00025 || Math.abs(target-progress) > .23) progress = target;
      else {
        progress += (target-progress)*(1-Math.exp(-dt/44));
        request();
      }
    }
    try {
      if (!fallback) {
        if (!lighting.complete) return;
        if (!lighting.naturalWidth) throw Error("Lighting unavailable");
        if (!render) {
          prepare();
          if (!mesh) return;
          render = build(canvas,mesh);
          mesh = null;
        }
        render(progress);
        view.classList.add("ready");
      }
    } catch (error) {
      console.warn("Ruang walkthrough unavailable", error);
      section.classList.add("unavailable");
      fallback = true;
      view.classList.remove("ready");
      progress = 0;
      active = -1;
    }
    const current = progress < .21 ? 0 : progress < .37 ? 1 : progress < .67 ? 2 : 3;
    if (current !== active) {
      active = current;
      if (fallback) view.style.backgroundImage = 'url("' + new URL("walk-" + current + ".webp?v=4", scriptURL) + '")';
      stops.forEach((b, i) => b.setAttribute("aria-pressed", String(i === current)));
      view.querySelector("h2").textContent = stops[current].title;
      view.querySelector(".step").textContent = "0" + (current + 1);
    }
    view.querySelector(".walk-line i").style.transform = "scaleX(" + progress + ")";
  }
  function request() {
    if (visible && !pending) {
      pending = true;
      requestAnimationFrame(draw);
    }
  }
  stops.forEach(b => b.onclick = () => {
    if (still.matches || fallback) {
      progress = +b.dataset.stop;
      request();
    } else {
      const r = section.getBoundingClientRect();
      scrollTo({top: scrollY + r.top + (r.height - view.offsetHeight) * b.dataset.stop});
    }
  });
  const observer = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    request();
  }, {rootMargin:"70% 0px"});
  observer.observe(section);
  lighting.onload = lighting.onerror = request;
  addEventListener("scroll", () => { if (!still.matches) request(); }, { passive:true });
  new ResizeObserver(request).observe(view);
  still.addEventListener("change", request);
  canvas.addEventListener("webglcontextlost", e => {
    e.preventDefault();
    view.classList.remove("ready");
    render = null;
    fallback = true;
    section.classList.add("unavailable");
    active = -1;
    request();
  });
  canvas.addEventListener("webglcontextrestored", () => {
    fallback = false;
    section.classList.remove("unavailable");
    view.style.backgroundImage = "";
    observer.unobserve(section);
    observer.observe(section);
  });

  // Camera keyframes: scroll, x, eye height, z, yaw, pitch. Cubic interpolation
  // keeps the gaze continuous as the path bends around the coffee table.
  const path = [
    [0, -6.45, 1.41, 15.4, 29, 10],
    [.09, -2.43, 1.42, 9.4, 21, 6],
    [.18, -.32, 1.44, 4.65, 8, 1],
    [.245, .02, 1.46, 1.78, 0, -2],
    [.31, .04, 1.60, -.36, -3, -4],
    [.43, .22, 1.5, -2.45, -9, -8],
    [.51, 1.06, 1.48, -3.15, -22, -9],
    [.64, 2.24, 1.48, -3.76, 39, -7],
    [.76, 3.65, 1.48, -4.4, 80, -5],
    [.89, 5.7, 1.51, -2.52, 29, -7],
    [1, 8.39, 1.53, -2.22, -16, -6],
  ];
  function camera(p) {
    const i = path.findLastIndex(k => k[0] <= p && k[0] < 1);
    const a = path[Math.max(0,i-1)], b = path[i], c = path[i+1], d = path[Math.min(path.length-1,i+2)];
    const u = (p-b[0])/(c[0]-b[0]);
    const pose = b.slice(1).map((v,k) => {
      const n = k+1, delta = c[n]-v;
      return v + u*u*(3-2*u)*delta + .5*u*(1-u)*((1-u)*(c[n]-a[n])-u*(d[n]-v));
    });
    // Step phase follows travelled distance, with no idle or reduced-motion sway.
    if(!still.matches) {
      const phase = (p < .31 ? p*16/.31 : 16+(p-.31)*11/.69)*Math.PI/.78;
      const weight = Math.min(1,p*18,(1-p)*18);
      pose[1]+=Math.sin(phase*2)*.009*weight;
      pose[0]+=Math.sin(phase)*.014*weight;
    }
    return pose;
  }

  function model() {
    // Grow by powers of two when edits add geometry. Avoid a large JS number array.
    let data = new Float32Array(2500000), used=0;
    function emit(values) {
      if(used+values.length>data.length){
        const larger=new Float32Array(data.length*2);
        larger.set(data); data=larger;
      }
      data.set(values,used);
      used+=values.length;
    }
    // Keep atlas placement deterministic across JS engines (dimensions in metres).
    // Each lit wall or furniture face has its own padded rectangle.
    let atlasX=0, atlasY=0, row=0;
    const atlas=2048, tiles=[];
    let seed = 183;
    const random = () => (seed = seed*16807%2147483647)/2147483647;
    const ink = 0x342d25, oak = 0xab7146, stone = 0xe6dac3, trim = 0x282a25;
    const sub = (a,b) => a.map((v,i) => v-b[i]);
    const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
    const unit = v => v.map(x => x/Math.hypot(...v));
    function face(a,b,c,d,color,mat=0,rect=false) {
      const normal = unit(cross(sub(b,a),sub(c,a)));
      const rgb = [color>>16,(color>>8)&255,color&255].map(x=>x/255);
      let w=mat===6?2047:0,h=w;
      if(rect && mat!==4 && mat!==8){
        const u=Math.min(22,Math.hypot(...sub(a,b))),v=Math.min(22,Math.hypot(...sub(a,d)));
        if (u>.105001 && v>.105001 && u*v>.090001 && mat!==7) {
          w=Math.round(u*22+1e-6); h=Math.round(v*22+1e-6);
          tiles.push({w,h,offset:used});
        }
      }
      for(const p of d?[a,b,c,a,c,d]:[a,b,c]) emit([...p,...normal,...rgb,mat,
        ((p===b||p===c?w:0)+.5)/atlas,((p===c||p===d?h:0)+.5)/atlas]);
    }
    function box(x,y,z,w,h,l,color,mat=0,angle=0) {
      const co=Math.cos(angle),si=Math.sin(angle);
      function point(i,j,k) {
        return [x+(i*w*co-k*l*si)/2,y+j*h/2,z+(i*w*si+k*l*co)/2];
      }
      const a=point(-1,-1,-1), b=point(1,-1,-1), c=point(1,1,-1), d=point(-1,1,-1);
      const e=point(-1,-1,1), f=point(1,-1,1), g=point(1,1,1), h1=point(-1,1,1);
      for(const q of [[a,d,c,b],[e,f,g,h1],[a,e,h1,d],[b,c,g,f],[d,h1,g,c],[a,b,f,e]])
        face(...q,color,mat,true);
    }
    // Revolved profiles for lights, ceramics, tables and turned timber.
    function lathe(x,y,z,profile,color,mat=0,count=24) {
      const ring = (i,[r,h])=>[x+r*Math.cos(2*Math.PI*i/count),y+h,z+r*Math.sin(2*Math.PI*i/count)];
      for(let j=1;j<profile.length;j++) for(let i=0;i<count;i++) {
        const a=profile[j-1], b=profile[j];
        face(ring(i,a),ring(i,b),ring(i+1,b),ring(i+1,a),color,mat);
      }
    }
    const cyl=(x,y,z,r,h,c,m=0,n=16)=>lathe(x,y,z,[[r,0],[r,h],[.0001,h]],c,m,n);
    function branch(a,b,r,color) {
      const axis=unit(sub(b,a)), side=unit(cross(axis,[0,0,1])), third=cross(side,axis);
      const point=(p,i,w)=>p.map((v,j)=>v+w*(side[j]*Math.cos(i*Math.PI/3)+third[j]*Math.sin(i*Math.PI/3)));
      for(let i=0;i<6;i++)face(point(a,i,r),point(a,i+1,r),point(b,i+1,r*.68),point(b,i,r*.68),color,1);
    }
    function crown(x,y,z,r,count) {
      for(let i=0;i<count;i++) {
        const t=random()*6.28, d=Math.sqrt(random())*r, X=x+d*Math.cos(t), Z=z+d*Math.sin(t);
        const Y=y+(random()-.5)*r*.9, size=r*(.062+random()*.105);
        const u=Math.sin(t)*size,v=Math.cos(t)*size;
        const green=[0x4b5c2d,0x748045,0x87944c,0x38482e,0xa5a457][i%5];
        face([X-v,Y,Z-u],[X-u*.55,Y+size*.35,Z+v*.55],[X+v,Y+size*.5,Z+u],[X+u*.55,Y-size*.2,Z-v*.55],green,6);
      }
    }
    function tree(x,z,h) {
      const trunk=[x-.26,h*.42,z+.25];
      branch([x,-.35,z],trunk,h*.038,0x644932);
      for(let i=0;i<10;i++){
        const t=2.4*i, end=[x+Math.cos(t)*h*.27,h*(.61+random()*.32),z+Math.sin(t)*h*.26];
        const fork=[(end[0]+trunk[0])/2,end[1]*.8,(end[2]+z)/2];
        branch(trunk,fork,h*.014,0x53412c);
        branch(fork,end,h*.009,0x59432e);
        crown(...end,h*.21,130);
      }
    }
    // Soft, continuous normals at upholstered seams. The interior block
    // casts the contact shadow while this outer skin rounds the silhouettes.
    function cushion(x,y,z,w,h,l,color,angle=0,lean=0) {
      const offsets=[-1,-.93,-.78,-.44,0,.44,.78,.93,1];
      function rotate([a,b,c]){
        const u=a*Math.cos(lean)-b*Math.sin(lean);
        return [u*Math.cos(angle)-c*Math.sin(angle),a*Math.sin(lean)+b*Math.cos(lean),u*Math.sin(angle)+c*Math.cos(angle)];
      }
      for(let axis=0;axis<3;axis++)for(let sign of [-1,1]){
        const grid=[];
        for(let a of offsets)for(let b of offsets){
          const q=[];
          q[axis]=sign;q[(axis+1)%3]=a;q[(axis+2)%3]=b;
          const r=q.map((k,j)=>k*[w,h,l][j]/2);
          const sz=[w,h,l];
          const outer=r.map((k,j)=>Math.sign(k)*Math.max(0,Math.abs(k)-sz[j]/2+.072));
          const normal=unit(outer);
          const point=rotate(r.map((k,j)=>k-outer[j]+normal[j]*(.072+.024*(1-a*a)*(1-b*b))));
          const rgb=[color>>16,(color>>8)&255,color&255].map(t=>t/255);
          grid.push([x+point[0],y+point[1],z+point[2],...rotate(normal),...rgb,3,0,0]);
        }
        for(let i=0;i<72;i++)if(i%9!==8){
          for(const j of [0,1,10,0,10,9])emit(grid[i+j]);
        }
      }
    }
    // Camera-facing courtyard. The ground drops below the timber terrace.
    const charcoal=0x22212a, walnut=0x6d4434, chalk=0xece6da;
    box(2,-.31,-1,64,.32,58,0x547038,7);
    for(const [x,z,h] of [[-10,4,9],[-9,-6,11],[13,-5,8],[12,8,10],[-4,-12,8],[5,-13,7],[10,-13,8],[16,4,7]])tree(x,z,h);
    for(let i=0;i<36;i++) crown(1+random()*16,random(),-9-random()*3,1.15,36);
    box(-10,1,-1,.25,2.6,36,trim,1);
    box(15,1,-1,.25,2.6,36,trim,1);
    for(let i=0;i<19;i++) crown(-9,1.45+random(),-5+i,1.6,65);
    for(let i=0;i<12;i++) crown(10+random()*3,1+random()*2,1+i,1.9,55);
    // Pale branching gum, set just outside the entrance.
    const root=[-1.85,-.26,3.45], fork=[-1.65,3.25,3.48];
    branch(root,[-1.72,1.68,3.37],.435,0xafa49a);
    branch([-1.72,1.44,3.37],fork,.32,0xcbbeb2);
    for(const [x,y,z,r] of [[-2.5,5.56,3.2,.175],[-.48,5.55,3.8,.26],[-1.13,6.2,2.9,.145]]){
      branch(fork,[x,y,z],r,0xbcb1aa);
      for(let j=0;j<5;j++){
        const t=j*2.4+x, end=[x+Math.cos(t)*3.1,y+.8+random()*2.4,z+Math.sin(t)*2.95];
        const elbow=[x+Math.cos(t)*1.3,y+.84,z+Math.sin(t)*1.2];
        branch([x,y,z],elbow,r*.52,0x93877e);
        branch(elbow,end,r*.34,0x897f79);
        for(let k=0;k<4;k++){
          const tip=[end[0]+random()*3-1.5,end[1]+random()*1.45,end[2]+random()*2-1];
          branch(end,tip,.035,0x70685f);
          crown(...tip,1.45,70);
        }
      }
    }
    // Recessed upper glazing, dark surround and fins.
    box(3,-.17,-4,15,.34,8.7,stone,2);
    box(3,3.48,-3.78,16,.44,9.5,charcoal);
    box(3,3.25,-3.78,15.7,.05,9.4,0xcb9a6e,1);
    box(1.1,5.12,-3.68,9.1,3.25,7.33,chalk,2);
    box(1.1,6.55,.22,9.16,.48,1.12,charcoal);
    box(1.1,3.55,.26,9.16,.4,1.04,charcoal);
    for(const x of [-3.24,5.44])box(x,5.04,.35,.49,3.11,.88,charcoal);
    for(let i=0;i<20;i++){
      const x=-2.97+i*.408;
      box(x,5.02,.33,.052,2.66,.26,charcoal);
      box(x+.2,5.02,.12,.392,2.64,.08,[0xffe1a5,0xfff5dc,0x9a7b5c,0xffe7bc,0x443633][i%5],8);
    }
    // Vertical timber rainscreen with a low ribbon window.
    box(-4.45,1.61,0,6.72,3.25,.29,0x382425,1);
    for(let i=0;i<85;i++) {
      const x=-7.75+i*.079;
      box(x,1.61,.17,.061,3.22,.088,walnut,1);
    }
    function windowFrame(x,y,w,h) {
      box(x,y,.23,w+.2,h+.2,.17,charcoal);
      box(x,y,.325,w,h,.045,0xffd49b,8);
      box(x+.12*w,y,.37,.039,h,.05,ink);
    }
    windowFrame(-2.73,1.63,2.28,.53);
    windowFrame(-6.2,1.31,1.21,2.34);
    box(-1.05,1.61,-.96,.14,3.22,2.12,oak,1);

    box(1.27,1.62,-.68,.18,3.23,1.72,stone,2);
    for(let i=0;i<9;i++)box(1.16,1.62,-.12-i*.16,.04,3.23,.048,walnut,1);
    for(let i=0;i<4;i++)box(-1.012,1.6,-.5-i*.42,.07,3.18,.012,ink);
    box(-.91,1.36,-1.74,.045,1.04,.043,0xb39861);
    for(const y of [.93,1.79])box(-.95,y,-1.74,.15,.035,.043,0xac8854);
    box(.05,-.055,.64,2.41,.11,.64,0xd1c2a3,2);
    box(.05,-.105,1.2,2.41,.08,.48,0xc8b794,2);
    // Covered outdoor dining, seen across the lawn.
    box(4.66,-.23,3.68,6.3,.46,7.4,walnut,1);
    box(4.66,.01,3.68,6.3,.04,7.4,stone,2);
    box(4.64,3.5,3.62,6.63,.56,7.85,charcoal,1);
    box(4.65,3.2,3.6,6.4,.07,7.67,chalk,2);
    box(7.71,1.61,3.66,.27,3.26,7.64,chalk,2);
    for(const z of [.82,3.4,6.32,6.44,7.23])box(1.6,1.61,z,.068,3.22,.066,charcoal);
    for(const x of [1.62,3.59,5.6,7.54])box(x,1.61,7.29,.075,3.22,.07,charcoal);
    for(const z of [1.4,4.12,6.85])for(const x of [2.1,6.77])lathe(x,3.158,z,[[.083,0],[.001,0]],0xfff3cd,4);
    box(4.5,.79,4.6,1.25,.09,3.02,0xc89d75,1);
    for(const z of [3.43,5.77])box(4.5,.41,z,.85,.78,.14,ink,1);
    for(const z of [3.6,4.6,5.6])for(const side of [-1,1]){
      const x=4.5+side*.89;
      for(const a of [-.21,.21])for(const b of [-.22,.22])box(x+a,.25,z+b,.039,.47,.04,ink);
      box(x,.49,z,.48,.11,.54,0xb7aa91,3);
      box(x+side*.23,.74,z,.066,.51,.54,0xa69680,3);
    }
    box(7,.52,3.85,1,.98,6.81,0xb78453,1);
    box(6.96,1.03,3.85,1.08,.07,6.92,stone,2);
    box(7.52,2.43,3.85,.27,1.43,6.81,0xb98858,1);
    box(7.31,1.72,3.85,.11,.024,6.8,0xffce7e,4);
    // Terrace joinery and the built-in grill at the garden end.
    box(2.38,.49,6.82,1.45,.93,.72,trim);
    box(2.38,.99,6.82,1.52,.08,.8,0x878078);
    box(2.38,1.14,6.78,1.25,.24,.54,charcoal);
    box(2.38,1.31,6.78,1.18,.1,.48,0x494c51);
    for(let j=0;j<5;j++)box(1.87+j*.26,.88,6.44,.08,.08,.07,0xc4b49e);
    for(let j=0;j<9;j++)box(6.49,.52,.58+j*.8,.02,.86,.012,ink);
    for(let i=0;i<7;i++)box(3.29+i*1.18,1.62,0,.052,3.24,.09,trim);
    box(-4.26,1.6,-4,.25,3.3,8,stone,2);
    box(-.18,1.6,-8,8.45,3.3,.26,0xeadcc2,2);
    box(10.36,1.6,-4,.28,3.3,8,stone,2);
    for(let i=0;i<6;i++)box(4+i*1.24,1.62,-8,.065,3.24,.1,ink);
    for(let i=0;i<17;i++)box(4.22+i*.125,1.62,-7.88,.055,3.24,.25,oak,1);
    box(6.7,1.6,-13,17,3.3,.2,0xccbaa0,2);
    tree(8,-10.7,4);
    box(7,-.18,-10,7,.2,4,0x70938a,5);
    // Gallery wall with a floating console and a three-colour relief.
    box(-.7,.42,-7.52,5,.36,.64,0x86512e,1);
    box(-.7,.62,-7.52,5.1,.055,.68,stone,2);
    for(let i=0;i<5;i++)box(-2.4+i*.82,.4,-7.19,.009,.34,.012,ink);
    box(-.6,1.91,-7.81,2.53,1.93,.08,ink);
    box(-.6,1.91,-7.76,2.46,1.86,.04,0xebd7b7,2);
    for(let i=0;i<56;i++){
      const p=k=>[-.86+.75*Math.cos(k*.1122),1.98+.75*Math.sin(k*.1122),-7.729];
      face([-.86,1.98,-7.729],p(i),p(i+1),null,0xb74825,2);
    }
    box(-.18,1.43,-7.71,1.25,.47,.01,0x253b35);
    box(.18,2.15,-7.7,.085,1.38,.01,ink);
    function vase(x,y,z,r,c) {
      lathe(x,y,z,[[r*.65,0],[r,r*.75],[r,r*1.32],[r*.42,r*1.96],[r*.42,r*2.35],[r*.29,r*2.35]],c,2);
    }
    vase(-2.55,.65,-7.5,.21,trim);
    vase(-2.1,.65,-7.53,.12,0xbd7447);
    // Potted olive, tucked into the recess at the edge of the lounge.
    lathe(2.85,0,-7.05,[[.27,0],[.39,.54],[.38,.65],[.3,.65]],0x7d674e,2);
    for(let i=0;i<10;i++){
      const end=[2.85+Math.cos(i*2.4)*.56,1.5+i*.11,-7.05+Math.sin(i*2.4)*.49];
      const fork=[2.83,1.14+i*.048,-7.05];
      if(!i)branch([2.85,.48,-7.05],[2.83,1.7,-7.05],.046,0x53412c);
      branch(fork,end,.022,0x53412c);
      crown(...end,.48,140);
    }
    // Low upholstered seating, rug, books and stone coffee table.
    box(-1.16,.014,-4.93,4.56,.025,4.32,0xc5aa82,3);
    for(let i=0;i<7;i++)box(-1.16,.028,-6.88+i*.06,4.56,.002,.018,ink);
    box(-2.68,.18,-4.97,1.38,.2,3.78,ink);
    box(-3.2,.62,-4.97,.29,.79,3.76,0xd6c7a7,3);
    for(let i=0;i<3;i++){
      const z=-6.17+i*1.2;
      cushion(-2.56,.39,z,1.18,.31,1.18,0xe8ddc9);
      cushion(-2.96,.75,z,.32,.62,1.15,0xe3d5bb,0,.14);

    }
    for(const z of [-6.72,-3.22])box(-2.58,.49,z,1.14,.61,.27,0xd7c9b1,3);
    cushion(-2.65,.8,-3.65,.28,.53,.54,0x9a4325,.4,.27);
    cushion(-2.63,.8,-6.24,.28,.51,.53,0x586242,-.27,.32);
    cyl(-.65,.03,-5,.49,.3,0x694632,1,36);
    cyl(-.65,.33,-5,.91,.11,0xe1c8a4,2,56);
    box(-.47,.466,-4.7,.47,.045,.34,trim,0,.2);
    box(-.47,.51,-4.7,.39,.045,.28,stone);
    vase(-.96,.45,-5.19,.14,0x3c4332);
    cyl(-3.29,0,-2.27,.32,.06,ink);
    cyl(-3.29,0,-2.27,.023,1.74,ink);
    lathe(-3.29,1.35,-2.27,[[.46,0],[.32,.44],[.01,.44]],0xffdc97,4);
    // Thin entrance tread joints, timber panel reveals and recessed ceiling lights.

    for(let i=0;i<15;i++)box(-3.7+i*.96,3.215,-3.62,.009,.018,9.68,0x543624);
    for(const x of [-2.1,1.85,4.35,9.27])for(const z of [-1.15,-6.85]){
      cyl(x,3.18,z,.103,.043,ink);
      lathe(x,3.175,z,[[.095,0],[.001,0]],0xffe7ae,4);
    }
    // Dining room, with a ribbed pendant and six timber chairs.
    box(7,.77,-4.97,3.44,.13,1.3,0xa56033,1);
    for(const x of [5.84,8.16])box(x,.36,-4.97,.29,.73,1.04,0x724323,1);
    for(const x of [5.84,7,8.16])for(const side of [-1,1]){
      const z=-4.97+side*.97;
      for(const i of [-1,1])for(const j of [-1,1])cyl(x+i*.225,0,z+j*.215,.032,j===side?.84:.44,ink,0,8);
      box(x,.46,z,.58,.1,.54,0xaa7443,1);
      box(x,.52,z,.52,.04,.48,0xd6c6a1,3);
      box(x,.82,z+side*.236,.61,.19,.066,0x8c492c,1);
    }
    vase(7,.84,-4.97,.2,0x7c4127);
    for(let i=0;i<5;i++){
      const end=[6.55+random()*.9,1.37+random()*.33,-5.2+random()*.45];
      branch([7,1.22,-4.97],end,.008,0x53452e);
      crown(...end,.19,28);
    }
    for(const x of [6.26,7.74]){
      cyl(x,2.34,-4.97,.012,1.01,ink);
      lathe(x,1.86,-4.97,[[.04,0],[.41,.06],[.59,.2],[.58,.28],[.37,.4],[.14,.47],[.03,.48]],0xffdda0,4,36);
      for(let i=0;i<8;i++) {
        const r=[.37,.47,.54,.60,.60,.56,.464,.38][i];
        lathe(x,1.91+i*.05,-4.97,[[r,0],[r,.012]],0xb6824d,0,32);
      }
    }
    box(9.92,.45,-4,.61,.9,7.7,oak,1);
    box(9.87,.93,-4,.8,.09,7.7,stone,2);
    box(10.12,2.23,-4,.21,1.74,7.7,0x59402d,1);
    for(let i=0;i<3;i++){
      box(9.91,1.39+i*.57,-4,.58,.045,7.64,ink);
      for(let j=0;j<6;j++)vase(9.84,1.42+i*.57,-7+j*1.09+random()*.5,.065+random()*.105,[stone,0xad5d38,ink][j%3]);
    }
    // Small place settings.
    for(const x of [5.86,8.14])for(const z of [-5.33,-4.61]){
      cyl(x,.837,z,.227,.009,0x6a4427,1,28);
      lathe(x,.847,z,[[.002,.008],[.134,.008],[.17,.03],[.175,.03],[.136,0]],0xf3e8ce,2,36);
      cyl(x+.27,.837,z,.058,.118,0x445043,2,18);
    }
    for(const {w,h,offset} of tiles.sort((a,b)=>b.h-a.h)){
      if (atlasX+w+3>atlas){atlasY+=row; atlasX=row=0;}
      for(let i=offset;i<offset+72;i+=12){
        data[i+10]+=(atlasX+1)/atlas;
        data[i+11]+=(atlasY+1)/atlas;
      }
      atlasX+=w+3; row=Math.max(row,h+3);
      if(atlasY+row>atlas) throw Error("Lighting atlas overflow");
    }
    return data.subarray(0,used);
  }

  // Indirect visibility and direct light are baked by tools/bake.cpp. Only
  // material response, glass reflections and distance haze vary with the eye.
  const vertex = `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 color;
    layout(location=3) in float material;
    layout(location=4) in vec2 uvLight;
    uniform mat3 axes;
    uniform vec3 eye;
    uniform vec2 projection;
    out vec3 P,N,C;
    out vec2 lm;
    flat out int M;
    void main(){
      lm=uvLight; P=position; N=normal; C=color; M=int(material);
      vec3 p=axes*(P-eye);
      gl_Position=vec4(p.xy*projection,1.002*p.z-.08,p.z);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec3 P,N,C;
    in vec2 lm;
    flat in int M;
    uniform sampler2D grain;
    uniform sampler2D lightmap;
    uniform vec3 eye;
    out vec4 result;
    float noise(vec2 p){return texture(grain,p/256.).r-.5;}
    float spot(vec2 o,vec2 size){
      vec2 d=(P.xz-o)/size;
      return smoothstep(.0,1.,dot(d,d));
    }
    void main(){
      vec3 ray=normalize(P-eye);
      if(M==6){
        // Taper each leaf cluster. Split lobes break up hard polygon edges.
        vec2 q=lm*2.-1.;
        float l=abs(q.x);
        if(abs(q.y+.23*sin(q.x*3.1))>(1.-l*l)*(.58+.21*cos(q.x*11.)))discard;
        result=vec4(C*vec3(.36,.42,.46)*(.92+.28*q.y)+vec3(.024,.04,.066),1.);
        return;
      }
      vec3 n=normalize(dot(N,ray)<0.?N:-N);
      vec2 uv=abs(n.y)>.6?P.xz:vec2(abs(n.x)>.6?P.z:P.x,P.y);
      vec3 base=C;
      float grit=noise(uv*360.);
      if(M==1){
        vec2 st=uv*vec2(104.,4.);
        st.x+=noise(uv*3.)*2.;
        base*=1.+.26*noise(st)+.16*noise(st*3.)+.13*grit;
        base*=.84+.16*smoothstep(0.,.052,fract(uv.x*5.));
      }
      if(M==2||M==3){
        base*=1.+.05*noise(uv*2.)+.04*noise(uv*29.)+(M==3?.24:.09)*grit;
        if(M==2 && P.y<.001 && P.z<0.){
          vec2 seam=abs(fract(P.xz/1.3)-.5);
          base*=1.-.16*smoothstep(.495,.5,max(seam.x,seam.y));
        }
      }
      if(M==5)base*=1.+noise(uv*vec2(4.,62.))*.27;
      bool inside=P.z<.35 && P.z> -8. && P.x<10.5 && P.x> -4.3 && P.y<3.25;
      bool terrace=P.z>.35&&P.z<7.54&&P.x>1.48&&P.x<7.68&&P.y<3.24;
      bool room=inside||terrace;
      vec3 baked=texture(lightmap,lm).rgb;
      if(lm.x<.0004)baked=vec3(.91,room?.24:0.,room?0.:.32);
      float ao=baked.r;
      vec3 light=vec3(.38,.43,.57)*(.87+.32*n.y+.17*n.x+.1*n.z+baked.b*.45);
      if(room){
        light=vec3(.55,.49,.42)*(.97+.2*n.y+.12*n.z-.13*n.x);
        light+=vec3(.20,.25,.36)*baked.b;
        if(terrace)light+=vec3(.32,.25,.17);
        if(inside) {
          vec3 d=P-vec3(7.,1.86,-5.);
          light+=vec3(.69,.45,.19)/(1.+dot(d,d));
          d=P-vec3(-.65,2.48,-7.23);
          light+=vec3(.66,.45,.22)/(1.+dot(d,d));
          d=P-vec3(-3.29,1.33,-2.27);
          light+=vec3(.56,.32,.10)/(1.+dot(d,d));
        }
        if(P.y<.035) {
          float shadow=spot(vec2(-.65,-5.),vec2(1.23))*spot(vec2(-2.7,-4.97),vec2(1.2,2.7))
            *spot(vec2(7.,-4.97),vec2(2.8,1.95))*spot(vec2(-.7,-7.55),vec2(3.6,.84))*spot(vec2(2.85,-7.05),vec2(.71));
          light*=.47+.53*shadow;
        }
      }
      light+=vec3(1.17,.89,.54)*baked.g;
      light*=.36+.64*ao;
      if(M==7){
        base*=1.+.38*noise(uv*60.)+.34*noise(uv*3.)+.2*grit;
        light*=.46+.54*spot(vec2(-1.85,3.45),vec2(1.3));
        light+=vec3(.82,.46,.13)*(1.-spot(vec2(1.56,3.37),vec2(1.85,5.3)));
      }
      if(M==3){
        light*=.63+.37*smoothstep(.23,.75,P.y);
        light+=vec3(.12,.10,.08)*max(0.,dot(n,normalize(vec3(1.,1.,.25))));
      }
      if(M==1&&P.z<0.&&abs(P.y-.835)<.002){
        light*=.56+.44*spot(vec2(7.,-4.97),vec2(.46));
        light*=.68+.32*smoothstep(.03,.42,length(abs(P.xz-vec2(7.,-4.97))-vec2(1.14,.36)));
      }
      if(abs(P.y-.44)<.001){
        light*=.44+.56*spot(vec2(-.96,-5.19),vec2(.31));
        light*=.53+.47*spot(vec2(-.47,-4.7),vec2(.46,.31));
      }
      if(P.z>.2&&P.z<1.25&&abs(P.x)<1.1){
        light+=vec3(.6,.39,.16)*(1.-smoothstep(.3,1.25,P.z));
      }
      if(M==1 && P.y>0. && C.r>.65 && C.b>.53 && P.z>1.){
        float bark=noise(uv*vec2(9.,3.))+noise(uv*vec2(26.,11.))*.44;
        base*=.61+.58*smoothstep(-.21,.1,bark)+.28*noise(uv*vec2(77.,18.));
        light+=vec3(.22,.17,.13)*smoothstep(-.1,.35,n.x);
      }
      vec3 c=base*light;
      if(M==8){
        float edge=smoothstep(.0,.45,6.43-P.y);
        float folds=sin(P.x*61.)*.06;
        c=C*(.82+folds+edge*.24)+.15*vec3(.48,.64,.95)*abs(ray.x);
      }
      if(M==4)c=C*(1.09+.19*n.y+.11*n.x);
      if(M==8){
        vec3 refl=reflect(ray,n);
        float bands=noise(refl.xy*vec2(8.,13.));
        c*=.78+.21*smoothstep(-.34,.24,bands);
        c+=vec3(.09,.11,.14)*smoothstep(-.2,.55,refl.y);
        if(P.y>3.7) c+=vec3(.11,.072,.027)*smoothstep(5.8,6.21,P.y);
      }
      if(P.y>3.1 && P.y<3.24 && P.z>1. && P.x>1.61){
        vec2 q=vec2(min(abs(P.x-2.1),abs(P.x-6.77)),mod(P.z-.04,2.72)-1.36);
        c+=vec3(.67,.5,.3)*exp(-length(q)*6.);
      }
      if(P.z>0. && P.y>3.2 && P.y<3.8 && P.x>1.3)
        c+=vec3(.078,.05,.036)*(1.-smoothstep(3.2,3.8,P.y));
      if(room && (M==1||M==2||M==0)){
        float grazing=pow(1.-abs(dot(n,ray)),4.);
        c+=vec3(.14,.15,.18)*grazing*ao;
        if(n.y>.98 && P.y<1.){
          vec3 r=reflect(ray,n);
          vec2 q=P.xz+r.xz*(3.15-P.y)/max(.08,r.y);
          vec2 a=abs(abs(q-vec2(-.125,-4.))-vec2(1.975,2.85));
          c+=vec3(.26,.2,.14)*exp(-dot(a,a)*1.8)*ao;
        }
      }
      c=mix(c,vec3(.61,.68,.8),smoothstep(10.,45.,distance(eye,P))*.54);
      c=c/(1.+max(c-.81,0.)*.84);
      result=vec4(c,1.);
    }`;
  function build(canvas,mesh) {
    const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,powerPreference:"low-power"});
    if (!gl) throw Error("WebGL 2 required");

    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
    for(let i=0;i<5;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,i===4?2:i===3?1:3,gl.FLOAT,false,48,i===4?40:i*12);
    }
    function program(frag) {
      const prog=gl.createProgram();
      for(const [type,code] of [[gl.VERTEX_SHADER,vertex],[gl.FRAGMENT_SHADER,frag]]){
        const s=gl.createShader(type);
        gl.shaderSource(s,code);
        gl.compileShader(s);
        if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
        gl.attachShader(prog,s);
        gl.deleteShader(s);
      }
      gl.linkProgram(prog);
      if(!gl.getProgramParameter(prog,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(prog));
      gl.useProgram(prog);
      return name=>gl.getUniformLocation(prog,name);
    }
    const tex=gl.TEXTURE_2D;
    gl.enable(gl.DEPTH_TEST);
    gl.bindTexture(tex,gl.createTexture());
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.pixelStorei(gl.UNPACK_COLORSPACE_CONVERSION_WEBGL,gl.NONE);
    gl.texImage2D(tex,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,lighting);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(tex,gl.createTexture());
    const noise=new Uint8Array(65536);
    crypto.getRandomValues(noise);
    gl.texImage2D(tex,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
    gl.generateMipmap(tex);
    const uniform=program(fragment);
    gl.uniform1i(uniform("grain"),1);
    gl.clearColor(.67,.74,.87,1);
    const eye=uniform("eye"),axes=uniform("axes"),projection=uniform("projection");
    const count=mesh.length/12;
    let last;
    return p=>{
      const w=view.clientWidth,h=view.clientHeight;
      if (!w || !h) return;
      const scale=Math.min(devicePixelRatio,Math.sqrt((w<800?600000:1650000)/(w*h)));
      const W=Math.round(w*scale),H=Math.round(h*scale);
      if(canvas.width!==W||canvas.height!==H){
        canvas.width=W;canvas.height=H;
      } else if(last===p)return;
      last=p;
      gl.viewport(0,0,W,H);
      const [x,y,z,yaw,pitch]=camera(p);
      const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
      const c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
      const f=Math.min(1.74,1.11*W/H+.29) + .46*Math.min(1,W/H)*Math.max(0,1-p/.25)**2;
      gl.uniform2f(projection,f*H/W,f);
      gl.uniform3f(eye,x,y,z);
      gl.uniformMatrix3fv(axes,false,[c,-s*v,s*u, 0,u,v, s,c*v,-c*u]);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,count);
    };
  }
})();
