// Canopy House. A conceptual, metre-scale model. +Y is up, the entrance faces +Z.
(() => {
  const scriptURL = document.currentScript.src;
  const section = document.querySelector("#walk");
  const view = section.querySelector(".view");
  const canvas = view.querySelector("canvas");
  const stops = [...view.querySelectorAll("[data-stop]")];
  const still = matchMedia("(prefers-reduced-motion: reduce)");
  let render, progress = 0, active = -1, pending = false, visible = false;

  let fallback = false;
  function draw() {
    pending = false;
    if (!visible) return;
    if (!still.matches && !fallback) {
      const bounds = section.getBoundingClientRect();
      progress = Math.max(0, Math.min(1, -bounds.top / (bounds.height - view.offsetHeight)));
    }
    try {
      if (!fallback) {
        if (!render) render = build(canvas);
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
      if (fallback) view.style.backgroundImage = 'url("' + new URL("walk-" + current + ".webp", scriptURL) + '")';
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
  }, {rootMargin:"45% 0px"});
  observer.observe(section);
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
    [0, 1.8, 1.54, 8.6, -10, 4],
    [.15, .28, 1.55, 3.25, -4, 0],
    [.28, 0, 1.55, .2, -2, -4],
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
    return b.slice(1).map((v,k) => {
      const n = k+1, delta = c[n]-v;
      return v + u*u*(3-2*u)*delta + .5*u*(1-u)*((1-u)*(c[n]-a[n])-u*(d[n]-v));
    });
  }

  function model() {
    const data = [];
    let seed = 183;
    const random = () => (seed = seed*16807%2147483647)/2147483647;
    const ink = 0x342d25, oak = 0xab7146, stone = 0xe6dac3, trim = 0x282a25;
    const sub = (a,b) => a.map((v,i) => v-b[i]);
    const cross = ([a,b,c],[x,y,z]) => [b*z-c*y,c*x-a*z,a*y-b*x];
    const unit = v => v.map(x => x/Math.hypot(...v));
    function face(a,b,c,d,color,mat=0) {
      const normal = unit(cross(sub(b,a),sub(c,a)));
      const rgb = [color>>16,(color>>8)&255,color&255].map(x=>x/255);
      for(const p of d?[a,b,c,a,c,d]:[a,b,c]) data.push(...p,...normal,...rgb,mat);
    }
    function box(x,y,z,w,h,l,color,mat=0,angle=0) {
      const co=Math.cos(angle),si=Math.sin(angle);
      function point(i,j,k) {
        return [x+(i*w*co-k*l*si)/2,y+j*h/2,z+(i*w*si+k*l*co)/2];
      }
      const a=point(-1,-1,-1), b=point(1,-1,-1), c=point(1,1,-1), d=point(-1,1,-1);
      const e=point(-1,-1,1), f=point(1,-1,1), g=point(1,1,1), h1=point(-1,1,1);
      for(const q of [[a,d,c,b],[e,f,g,h1],[a,e,h1,d],[b,c,g,f],[d,h1,g,c],[a,b,f,e]])
        face(...q,color,mat);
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
        const Y=y+(random()-.5)*r*.9, size=r*(.08+random()*.13);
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
    // Garden, reflecting pool, entrance bridge and a set-back first floor.
    box(2,-.48,-1,75,.3,60,0x737346,2);
    box(.3,-.22,5,11,.12,10,0x598786,5);
    for(let i=0;i<10;i++) box(0,-.09,i+.52,2.55,.18,.945,0xd2c8b3,2);
    for(const [x,z,h] of [[-5,4,8],[4.65,3.5,8],[13,-5,6],[8,10,8],[-4,-12,8],[5,-13,7],[10,-13,8],[16,4,7]])tree(x,z,h);
    for(let i=0;i<50;i++) {
      const x=(i%2?-1:1)*(2.7+random()*4);
      crown(x,random()*.68-.2,1.7+random()*7,.75,35);
    }
    for(let i=0;i<40;i++)crown(1+random()*16,random(),-9-random()*3,1.15,36);
    box(-8,1.2,-1,.28,3,24,0xb59e7e,2);
    box(15,1.2,-1,.28,3,24,0xb59e7e,2);
    box(5,1,11,30,2.8,.25,0xcebc96,2);
    for(let i=0;i<17;i++) crown(-6.8,1.3+random(),-5+i,1.6,70);
    for(let i=0;i<19;i++) crown(-6+i,1.5+random(),10,1.65,75);
    box(3,-.17,-4,15,.34,8.7,stone,2);
    box(3,3.48,-3.7,16,.42,10.1,stone,2);
    box(3,3.25,-3.7,15.7,.05,9.93,0x9a5c32,1);
    box(3,3.4,1.37,16,.13,.06,ink);
    box(-.5,4.97,-3.6,8.1,2.65,7,trim);
    for(let i=0;i<51;i++)box(-4.5+i*.16,5,-.04,.086,2.6,.28,0x65442f,1);
    box(-.5,6.4,-3.6,8.6,.24,7.65,trim);
    box(-3,1.61,0,3.8,3.25,.3,0x8e5636,1);
    for(let i=0;i<29;i++)box(-4.7+i*.122,1.61,.19,.051,3.22,.12,0xb67b49,1);
    box(2.22,1.61,.04,2.05,3.25,.3,stone,2);
    box(1.18,1.61,.12,.1,3.22,.46,trim);
    box(-1.05,1.61,-.96,.14,3.22,2.12,oak,1);
    box(-.932,1.36,-1.74,.08,.96,.055,0xddab59);
    box(1.1,1.62,-.68,.18,3.23,1.72,stone,2);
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
      box(-2.56,.39,z,1.18,.31,1.18,0xe8ddc9,3);
      box(-2.96,.75,z,.32,.62,1.15,0xe3d5bb,3);
      box(-1.965,.48,z,.026,.022,1.16,0xae9874,3);
      box(-2.79,1.025,z,.022,.018,1.13,0xb29971,3);
    }
    for(const z of [-6.72,-3.22])box(-2.58,.49,z,1.14,.61,.27,0xd7c9b1,3);
    box(-2.65,.8,-3.65,.28,.53,.54,0x9a4325,3,.4);
    box(-2.63,.8,-6.24,.28,.51,.53,0x4d5135,3,-.27);
    cyl(-.65,.03,-5,.49,.3,0x694632,1,36);
    cyl(-.65,.33,-5,.91,.11,0xe1c8a4,2,56);
    box(-.47,.466,-4.7,.47,.045,.34,trim,0,.2);
    box(-.47,.51,-4.7,.39,.045,.28,stone);
    vase(-.96,.45,-5.19,.14,0x3c4332);
    cyl(-3.29,0,-2.27,.32,.06,ink);
    cyl(-3.29,0,-2.27,.023,1.74,ink);
    lathe(-3.29,1.35,-2.27,[[.46,0],[.32,.44],[.01,.44]],0xffdc97,4);
    // Thin entrance tread joints, timber panel reveals and recessed ceiling lights.
    for(let i=0;i<9;i++)box(0,.001,1.018+i,2.54,.003,.034,ink);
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
    return new Float32Array(data);
  }

  // The sun and model never move, so the shadow map is rendered once.
  const vertex = `#version 300 es
    layout(location=0) in vec3 position;
    layout(location=1) in vec3 normal;
    layout(location=2) in vec3 color;
    layout(location=3) in float material;
    uniform mat3 axes;
    uniform vec3 eye;
    uniform vec2 projection;
    uniform bool baking;
    out vec3 P,N,C,S;
    flat out int M;
    const vec3 sun=normalize(vec3(.66,.56,.85));
    void main(){
      P=position; N=normal; C=color; M=int(material);
      vec3 u=normalize(cross(sun,vec3(0.,1.,0.)));
      vec3 v=cross(u,sun);
      vec3 local=P-vec3(3.,1.,-2.);
      vec3 light=vec3(dot(local,u),dot(local,v),-dot(local,sun)*.5)/13.;
      S=light*.5+.5;
      vec3 p=axes*(P-eye);
      gl_Position=baking?vec4(light,1.):vec4(p.xy*projection,1.002*p.z-.08,p.z);
    }`;
  const fragment = `#version 300 es
    precision highp float;
    in vec3 P,N,C,S;
    flat in int M;
    uniform highp sampler2DShadow depth;
    uniform sampler2D grain;
    uniform vec3 eye;
    out vec4 result;
    float shade(){
      if(any(greaterThan(abs(S.xy-.5),vec2(.498))))return 1.;
      vec3 s=S-vec3(0.,0.,.00046);
      return .25*(textureOffset(depth,s,ivec2(-1,0))+textureOffset(depth,s,ivec2(1,0))
        +textureOffset(depth,s,ivec2(0,1))+textureOffset(depth,s,ivec2(0,-1)));
    }
    float noise(vec2 p){return texture(grain,p/256.).r-.5;}
    float spot(vec2 o,vec2 size){
      vec2 d=(P.xz-o)/size;
      return smoothstep(.0,1.,dot(d,d));
    }
    void main(){
      vec3 n=dot(N,eye-P)>0.?N:-N;
      vec2 uv=abs(n.y)>.6?P.xz:vec2(abs(n.x)>.6?P.z:P.x,P.y);
      vec3 base=C;
      float grit=noise(uv*360.);
      if(M==1){
        vec2 st=uv*vec2(96.,3.);
        st.x+=noise(uv*3.)*1.35;
        base*=1.+.24*noise(st)+.14*noise(st*3.)+.15*grit;
        base*=.85+.15*smoothstep(0.,.045,fract(uv.x*5.));
      }
      if(M==2||M==3){
        base*=1.+.07*noise(uv*2.)+.06*noise(uv*29.)+(M==3?.34:.13)*grit;
        if(M==2 && P.y<.001 && P.z<0.){
          vec2 seam=abs(fract(P.xz/1.3)-.5);
          base*=1.-.17*smoothstep(.493,.5,max(seam.x,seam.y));
        }
      }
      if(M==5)base*=1.+noise(uv*vec2(4.,62.))*.27;
      vec3 sun=normalize(vec3(.66,.56,.85));
      float lit=shade()*(M==6?.9:max(dot(n,sun),0.));
      vec3 light=vec3(.68,.66,.62)+n.y*.155+n.x*.115+n.z*.065;
      light+=vec3(.78,.68,.48)*lit;
      if(P.z<0. && P.z> -8. && P.x<10.5 && P.x> -4.3){
        light+=vec3(.18,.135,.09)*smoothstep(-5.,.0,P.z);
        float wall=min(min(P.x+4.16,10.23-P.x),P.z+7.87);
        float edge=abs(n.y)>.5?wall:min(P.y,3.23-P.y);
        light*=.63+.37*smoothstep(-.04,.46,edge);
        light+=vec3(.54,.37,.22)/(1.+dot(P-vec3(-.7,2.5,-7.3),P-vec3(-.7,2.5,-7.3)));
        vec3 d=P-vec3(7.,1.86,-5.);
        light+=vec3(.69,.39,.11)/(1.+dot(d,d));
        if(P.y<.035) {
          float shadow=spot(vec2(-.65,-5.),vec2(1.23))*spot(vec2(-2.7,-4.97),vec2(1.2,2.7))
            *spot(vec2(7.,-4.97),vec2(2.8,1.95))*spot(vec2(-.7,-7.55),vec2(3.6,.84))*spot(vec2(2.85,-7.05),vec2(.71));
          light*=.38+.62*shadow;
          vec2 chair=abs(vec2(abs(P.x-7.),abs(P.z+4.97)) - vec2(abs(P.x-7.)<.58?0.:1.16,.97));
          vec2 foot=abs(chair-vec2(.225,.215));
          light*=.56+.44*smoothstep(.0,.19,length(foot));
          light*=.7+.3*smoothstep(.05,.68,length(chair));
        }
        if(abs(P.y-.835)<.001){
          light*=.58+.42*spot(vec2(7.,-4.97),vec2(.48,.33));
          light*=.69+.31*smoothstep(.0,.4,length(abs(P.xz-vec2(7.,-4.97))-vec2(1.14,.36)));
        }
        if(abs(P.y-.44)<.001){
          light*=.53+.47*spot(vec2(-.96,-5.19),vec2(.31));
          light*=.55+.45*spot(vec2(-.47,-4.7),vec2(.41,.31));
        }
      }
      vec3 c=M==4?C:base*light;
      c=mix(c,vec3(.91,.88,.77),smoothstep(9.,37.,distance(eye,P))*.78);
      c=c/(1.+max(c-.79,0.)*.79);
      result=vec4(c,1.);
    }`;
  function build(canvas) {
    const gl=canvas.getContext("webgl2",{alpha:false,antialias:true,powerPreference:"low-power"});
    if (!gl) throw Error("WebGL 2 required");
    const mesh=model();
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,mesh,gl.STATIC_DRAW);
    for(let i=0;i<4;i++){
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i,i===3?1:3,gl.FLOAT,false,40,i*12);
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
    const size=matchMedia("(pointer:coarse)").matches?1024:2048;
    const tex=gl.TEXTURE_2D;
    gl.bindTexture(tex,gl.createTexture());
    gl.texImage2D(tex,0,gl.DEPTH_COMPONENT24,size,size,0,gl.DEPTH_COMPONENT,gl.UNSIGNED_INT,null);
    gl.texParameteri(tex,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
    gl.texParameteri(tex,gl.TEXTURE_COMPARE_MODE,gl.COMPARE_REF_TO_TEXTURE);
    const fb=gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.DEPTH_ATTACHMENT,tex,gl.getParameter(gl.TEXTURE_BINDING_2D),0);
    gl.drawBuffers([gl.NONE]);
    gl.readBuffer(gl.NONE);
    gl.enable(gl.DEPTH_TEST);
    const bake=program("#version 300 es\nvoid main(){}");
    gl.uniform1i(bake("baking"),1);
    gl.viewport(0,0,size,size);
    gl.clear(gl.DEPTH_BUFFER_BIT);
    gl.drawArrays(gl.TRIANGLES,0,mesh.length/10);
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);
    gl.deleteFramebuffer(fb);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(tex,gl.createTexture());
    const noise=new Uint8Array(65536);
    crypto.getRandomValues(noise);
    gl.texImage2D(tex,0,gl.R8,256,256,0,gl.RED,gl.UNSIGNED_BYTE,noise);
    gl.generateMipmap(tex);
    const uniform=program(fragment);
    gl.uniform1i(uniform("grain"),1);
    gl.clearColor(.87,.91,.89,1);
    const eye=uniform("eye"),axes=uniform("axes"),projection=uniform("projection");
    const count=mesh.length/10;
    let last;
    return p=>{
      const w=view.clientWidth,h=view.clientHeight;
      if (!w || !h) return;
      const scale=Math.min(devicePixelRatio,Math.sqrt((w<800?650000:1650000)/(w*h)));
      const W=Math.round(w*scale),H=Math.round(h*scale);
      if(canvas.width!==W||canvas.height!==H){
        canvas.width=W;canvas.height=H;
      } else if(last===p)return;
      last=p;
      gl.viewport(0,0,W,H);
      const [x,y,z,yaw,pitch]=camera(p);
      const a=yaw*Math.PI/180,b=pitch*Math.PI/180;
      const c=Math.cos(a),s=Math.sin(a),u=Math.cos(b),v=Math.sin(b);
      const f=Math.min(1.7,1.11*W/H+.29);
      gl.uniform2f(projection,f*H/W,f);
      gl.uniform3f(eye,x,y,z);
      gl.uniformMatrix3fv(axes,false,[c,-s*v,s*u, 0,u,v, s,c*v,-c*u]);
      gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);
      gl.drawArrays(gl.TRIANGLES,0,count);
    };
  }
})();
