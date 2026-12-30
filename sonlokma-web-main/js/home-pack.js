// Ana sayfada yalnızca katalogdaki kahvaltılık fırın paketi gösterilir.
(async function initHomePack() {
  'use strict';

  const root = document.querySelector('.pack-hero');
  if (!root) return;

  const $ = id => root.querySelector('#' + id);
  const media = matchMedia('(prefers-reduced-motion: reduce)');
  const { showProduct } = initProductDialog(document.getElementById('paket-detayi'));
  const poster = $('still');
  let expanded = false;
  let product, shops, viewer = null;

  function script(src) {
    return new Promise((resolve, reject) => {
      const tag = document.createElement('script');
      tag.src = src;
      tag.onload = resolve;
      tag.onerror = reject;
      document.head.append(tag);
    });
  }

  function openDetails(opener) {
    showProduct(product, shops.get(product.isletmeId), opener);
  }

  function updatePoster() {
    poster.src = 'assets/image/hero/paket-' + (expanded ? product.id : 'kapali') + '.webp';
    poster.alt = expanded ? product.alt : 'Elinde SonLokma kutusu taşıyan SonLokma maskotu.';
    poster.setAttribute('aria-pressed', String(expanded));
  }

  const toggle = $('lid-toggle');
  $('pack-detail').onclick = () => openDetails($('pack-detail'));
  function toggleBox() {
    expanded = !expanded;
    toggle.querySelector('span').textContent = expanded ? 'Kutuyu kapat' : 'Kutuyu aç';
    $('scene').setAttribute('aria-pressed', String(expanded));
    if (viewer) viewer.toggle();
    else updatePoster();
  }
  toggle.onclick = toggleBox;
  function fallback() {
    viewer = null;
    $('scene').hidden = true;
    $('confetti').hidden = true;
    $('turn').hidden = $('pause').hidden = true;
    poster.hidden = false;
    if (!product) return;
    updatePoster();
    toggle.hidden = root.querySelector('.controls').hidden = false;
    poster.tabIndex = 0;
    poster.setAttribute('role', 'button');
    poster.setAttribute('aria-label', 'Kutuyu aç veya kapat');
    poster.onclick = toggleBox;
    poster.onkeydown = event => {
      if (event.key === 'Enter' || event.key === ' ') {
        event.preventDefault();
        if (!event.repeat) toggleBox();
      }
    };
  }

  try {
    const [products, businesses] = await loadSonLokmaCatalog();
    shops = new Map(businesses.map(shop => [shop.id, shop]));
    product = products.find(item => item.id === 'P003');
    if (!product || !shops.has(product.isletmeId)) return fallback();
  } catch {
    return fallback();
  }

  // Dosya protokolünde WebGL yerel resimleri doğrudan doku olarak kabul etmez.
  const local = location.protocol === 'file:';
  try {
    await Promise.all([
      script('assets/vendor/three/three.js'),
      script('js/sonlokma-box.js'),
      local ? script('data/anasayfa-dokular.js') : Promise.resolve()
    ]);
  } catch {
    return fallback();
  }
  const source = path => local ? globalThis.sonLokmaDokular[path] : path;
  const logo = new Image();
  logo.src = source(document.querySelector('.site-header .brand img').getAttribute('src'));
  const T = window.THREE;


  async function makeScene(){
    const canvas=$('scene'),renderer=new T.WebGLRenderer({canvas,antialias:true,alpha:true,powerPreference:'low-power'});
    const scene=new T.Scene(),camera=new T.PerspectiveCamera(360/Math.PI*Math.atan(385.714/2106),7/6,1,4000);
    camera.position.z=2106;
    const pi=Math.PI,tau=2*pi,V=(...a)=>new T.Vector3(...a);
    await Promise.all([logo.decode(),document.fonts.load('800 124px "Baloo 2"')]);
    const {pivot,tray,hinge,depth,X,Y,Z,paint,texture,mesh,random,noise} = createSonLokmaBox(renderer,logo,scene);
    root.style.setProperty('--paper','url('+noise.toDataURL()+')');
    const orbit = new T.Group();
    const rig = new T.Group();
    rig.add(pivot);
    scene.add(rig,orbit);
    const smooth = T.MathUtils.smoothstep;
    const openAngle = T.MathUtils.degToRad(200);
    // Ön yüz orijinal logodan gelir. Kutuya uzanan kol bilekte sonlanır.
    const mascot = new T.Group();
    rig.add(mascot);
    const width = 518, height = width * logo.height / logo.width;
    mascot.position.set(-171,-61,0);
    const front = paint(1024,1024,(ctx,w,h)=>{
      ctx.drawImage(logo,0,0,w,h);
      ctx.scale(w/320,h/320);
      ctx.beginPath();
      ctx.moveTo(253,110);
      ctx.lineTo(310,110);
      ctx.lineTo(310,169);
      ctx.lineTo(255,151);
      ctx.closePath();
      ctx.clip();
      ctx.clearRect(0,0,320,320);
    });
    // Arka panelde kapak kıvrımı ve silüet korunur, gövde desensizdir.
    const back = paint(1024,1024,(ctx,w,h)=>{
      ctx.drawImage(front,0,0);
      ctx.globalCompositeOperation='source-atop';
      ctx.scale(w/320,h/320);
      const coral=ctx.createLinearGradient(104,90,182,245);
      coral.addColorStop(0,'#ff7045');
      coral.addColorStop(1,'#ff613f');
      ctx.fillStyle=coral;
      ctx.beginPath();
      ctx.moveTo(83,110);
      ctx.lineTo(210,74);
      ctx.quadraticCurveTo(255,118,256,213);
      ctx.lineTo(108,247);
      ctx.closePath();
      ctx.fill();
    });
    const face = new T.MeshBasicMaterial({map:texture(front),alphaTest:.48});
    const reverse = new T.MeshBasicMaterial({map:texture(back),alphaTest:.48,side:T.BackSide});
    const panel = new T.PlaneGeometry(width,height);
    mesh(mascot,panel,face,0,0,0);
    mesh(mascot,panel,reverse,0,0,-36);
    const mask = paint(512,512,(ctx,w,h)=>ctx.drawImage(front,0,0,w,h));
    const pixels = mask.getContext('2d').getImageData(0,0,512,512).data;
    const rimPoints = [], rimColors = [];
    const color = new T.Color();
    function strip(x,y,dx,dy,shade) {
      const a = (x/512-.5)*width, b = (.5-y/512)*height;
      const c = a+dx*width/512, d = b-dy*height/512;
      rimPoints.push(a,b,0,c,d,0,c,d,-36,a,b,0,c,d,-36,a,b,-36);
      for(let n=0;n<6;n++) rimColors.push(color.r*shade,color.g*shade,color.b*shade);
    }
    for(let y=1;y<511;y++) for(let x=1;x<511;x++){
      const k = (y*512+x)*4;
      if(pixels[k+3]<122)continue;
      color.setRGB(pixels[k]/255,pixels[k+1]/255,pixels[k+2]/255,T.SRGBColorSpace);
      if(pixels[k-1]<122) strip(x,y,0,1,.62);
      if(pixels[k+7]<122) strip(x+1,y,0,1,.62);
      if(pixels[k+3-2048]<122) strip(x,y,1,0,.86);
      if(pixels[k+3+2048]<122) strip(x,y+1,1,0,.43);
    }
    const rimGeo = new T.BufferGeometry();
    rimGeo.setAttribute('position',new T.Float32BufferAttribute(rimPoints,3));
    rimGeo.setAttribute('color',new T.Float32BufferAttribute(rimColors,3));
    mesh(mascot,rimGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide}));

    // Kutu köşesi bileğin önünde durur. Ortak dönüşte temas noktası sabittir.
    const palm = V(-5,-64,36);
    pivot.rotation.set(.55285,-.205,.03484,'ZXY');
    pivot.scale.setScalar(.665);
    const grip = V(-X,-Y,Z).applyQuaternion(pivot.quaternion).multiplyScalar(pivot.scale.x);
    pivot.position.copy(palm).sub(grip);
    const bounds = [];
    for (const side of [-1,1]) {
      for (const y of [-Y,Y]) for (const z of [-Z,Z]) {
        bounds.push(V(side*X,y,z).multiplyScalar(pivot.scale.x)
          .applyQuaternion(pivot.quaternion).add(pivot.position));
      }
      for (const y of [-235,235]) for (const z of [-36,0]) {
        bounds.push(V(side*234,y,z).add(mascot.position));
      }
    }
    const point = V();
    // Kamera düzleminde kapak ve kutunun en dış köşelerine yer ayır.
    function fit(scale,offset,x,y,z) {
      const depth = z/camera.position.z;
      return 1/Math.max(1/scale,Math.abs(x+offset)/426+depth,Math.abs(y)/344+depth);
    }
    function framePackage(open) {
      hinge.rotation.x = -openAngle * open;
      tray.position.y = 52 * smooth(open,.055,.37);
      rig.rotation.set(pitch,yaw,0,'XYZ');
      const offset = (170+open*139)*Math.sin(yaw);
      let scale = 1;
      for (const corner of bounds) {
        point.copy(corner).applyQuaternion(rig.quaternion);
        scale = fit(scale,offset,point.x,point.y,point.z);
      }
      for (const side of [-1,1]) {
        point.set(side*262,7,depth).applyQuaternion(hinge.quaternion).add(hinge.position)
          .multiplyScalar(pivot.scale.x).applyQuaternion(pivot.quaternion)
          .add(pivot.position).applyQuaternion(rig.quaternion);
        scale = fit(scale,offset,point.x,point.y,point.z);
      }
      rig.scale.setScalar(scale);
      rig.position.set(offset*scale,5*Math.sin(time*1.73),0);
      const cue = 1-smooth(Math.abs(wrap(yaw)),.25,.75);
      toggle.style.opacity = cue;
      toggle.style.visibility = cue ? 'visible' : 'hidden';
    }

    // Kutunun ağzını ekran koordinatlarına taşı. Parçalar çıktıktan sonra
    // kutudan bağımsız olarak yer çekimiyle düşer.
    const confetti = $('confetti'), ctx = confetti.getContext('2d');
    const palette = ['#ffc93d','#ff8f3d','#fff5e8','#ff6452','#ffabd1','#96efe4'];
    let particles = [], pendingBurst = false;
    function burst() {
      rig.updateMatrixWorld(true);
      camera.updateMatrixWorld();
      particles = Array.from({length:105},(_,i)=>{
        const p = V((random()-.5)*360,Y,random()*240-40);
        p.applyMatrix4(pivot.matrixWorld).project(camera);
        return {x:270+(p.x+1)*450,y:208+(1-p.y)*386,
          vx:(random()-.61)*1090,vy:-290-random()*650,
          angle:tau*random(),speed:5+random()*11,age:0,
          size:7+random()*8,color:palette[i%palette.length]};
      });
      confetti.hidden = false;
    }
    function scatter(dt) {
      if (!particles.length) return;
      ctx.setTransform(confetti.width/1440,0,0,confetti.height/1111,0,0);
      ctx.clearRect(0,0,1440,1111);
      for (const p of particles) {
        p.age+=dt;p.vy+=1250*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;
        p.vx*=Math.exp(-dt*.95);p.angle+=dt*p.speed;
        ctx.save();ctx.translate(p.x,p.y);ctx.rotate(p.angle);
        ctx.globalAlpha=1-smooth(p.age,.82,1.52);
        ctx.scale(Math.cos(p.angle*.7),1);
        ctx.fillStyle=p.color;
        ctx.fillRect(-p.size*.35,-p.size*.7,p.size*.7,p.size*1.4);
        ctx.restore();
      }
      if (particles[0].age>=1.52) {particles=[];confetti.hidden=true}
    }
    // Susam ve kırıntılar farklı derinliklerde hareket eder.
    const crumb=new T.DodecahedronGeometry(1,0);
    const seed=new T.SphereGeometry(1,14,10);
    const oats=[0xebaa51,0xffcc86,0xf2b74b,0xc57326,0xffdd97].map(color=>new T.MeshStandardMaterial({color,roughness:.77}));
    const floaters=[];
    function float(obj,x,y,amount=8){floaters.push({obj,x,y,amount,phase:random()*tau});return obj}
    for(const [x,y,n,scale] of [[-352,112,8,.8],[327,-97,10,.78],[-80,266,10,.7],[106,-222,8,.7]]){
      for(let i=0;i<n;i++){
        const a=random()*tau,s=(random()**2)*8*scale+1,r=random()*67;
        const px=x+Math.cos(a)*r,py=y+Math.sin(a)*r;
        const obj=mesh(orbit,i%3?crumb:seed,oats[Math.floor(random()*5)],px,py,random()*200);
        obj.rotation.set(random()*3,random()*2,random()*6);
        obj.scale.set(s*1.32,s*.80,s*.8);float(obj,px,py,4+random()*7)
      }
    }
    // İki bombeli yıldızın ön ve arka yüzleri aynı yuvarlatılmış kenarı paylaşır.
    const gold = new T.MeshStandardMaterial({ color: 0xffb719, roughness: .32, metalness: .09 });
    function star(x, y, z, size, tilt) {
      const shape = new T.Shape();
      const points = Array.from({ length: 10 }, (_, i) => {
        const angle = i * pi / 5 + pi / 2;
        const radius = i % 2 ? .49 : 1;
        return new T.Vector2(radius * Math.cos(angle), radius * Math.sin(angle));
      });
      const start = points[9].clone().lerp(points[0], .5);
      shape.moveTo(start.x, start.y);
      points.forEach((pt, i) => {
        const target = pt.clone().lerp(points[(i + 1) % 10], .5);
        shape.quadraticCurveTo(pt.x, pt.y, target.x, target.y);
      });
      const geometry = new T.ExtrudeGeometry(shape, {
        depth: .13, bevelThickness: .16, bevelSize: .1, bevelSegments: 6, curveSegments: 10
      });
      geometry.center();
      const ornament = mesh(orbit, geometry, gold, x, y, z);
      ornament.scale.setScalar(size);
      ornament.rotation.set(-.27, .2, tilt);
      float(ornament, x, y, 10);
    }
    star(-357, 188, 18, 46, -.37);
    star(313, -210, 48, 40, .31);

    let time = 0, nowPrev = null, frame = 0, inView = true, paused = media.matches;
    let yaw = 0, goal = 0, pitch = 0, tilt = 0, drag = null, spin = null;
    let lid = 0;
    const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
    function request() {
      if (inView && !document.hidden && !frame) frame = requestAnimationFrame(draw);
    }
    function draw(now) {
      frame = 0;
      if (!inView || document.hidden) return;
      const dt = Math.min(.065, (now - (nowPrev ?? now)) / 1000);
      nowPrev = now;
      if (!paused && !drag) time += dt;
      const ease = paused ? 1 : 1 - Math.exp(-dt * (drag ? 15 : 9));
      pitch += (tilt - pitch) * ease;

      if (spin) {
        spin.elapsed += dt;
        const sweep = T.MathUtils.degToRad(365);
        yaw = spin.start + sweep*smooth(spin.elapsed,0,2.2)
          - (sweep-tau)*smooth(spin.elapsed,2.2,2.56);
        if (spin.elapsed >= 2.56) {
          yaw = goal = spin.start;
          spin = null;
        }
      } else {
        yaw += wrap(goal - yaw)*ease;
      }
      const closing = !expanded;
      if (closing) lid = paused ? 0 : Math.max(0,lid-dt/.78);
      else lid = paused ? 1 : Math.min(1,lid+dt/.94);
      const open = smooth(lid,0,1);
      const entry = 1-open;
      framePackage(open);
      if (pendingBurst && open >= .26 && !closing) {
        if (!paused && !media.matches) burst();
        pendingBurst = false;
      }
      scatter(dt);
      for(const f of floaters){
        const a=f.phase+time*1.43;
        f.obj.position.x=f.x*(1+entry*.055)+f.amount*.55*Math.cos(a);
        f.obj.position.y=f.y*(1+entry*.025)+f.amount*Math.sin(a);
        f.obj.rotation.y=.32*Math.cos(a);
      }
      renderer.render(scene,camera);
      if(!canvas.classList.contains('live')){
        canvas.tabIndex=0;canvas.classList.add('live');$('still').hidden=true;
        toggle.hidden=root.querySelector('.controls').hidden=false;
      }
      if (!paused) request();
    }
    function resize(){
      const w=Math.round(Math.min(Math.max(1.5,devicePixelRatio)*canvas.clientWidth,1624));
      confetti.width = Math.round(w*1.6);
      confetti.height = Math.round(w*1.6*1111/1440);
      if(w>0)renderer.setSize(w,Math.round(w*6/7),false);
      request()
    }
    function setPause(value){
      if(value) {particles=[];pendingBurst=false;confetti.hidden=true}
      paused=value;if(paused && spin){spin=null;yaw=goal=0}
      $('pause').title=paused?'Hareketi başlat':'Hareketi durdur';
      $('pause').setAttribute('aria-label',$('pause').title);
      $('pause').querySelector('use').setAttribute('href',paused?'#play-icon':'#pause-icon');
      request()
    }
    const home=()=>{spin=null;goal=0;tilt=0;request()};
    canvas.onpointerdown=e=>{
      if(e.button!==0||!e.isPrimary)return;
      spin=null;canvas.setPointerCapture(e.pointerId);
      drag={x:e.clientX,y:e.clientY,start:yaw,moved:false};goal=yaw
    };
    canvas.onpointermove=e=>{
      if(!drag||!canvas.hasPointerCapture(e.pointerId))return;
      const dx=e.clientX-drag.x,dy=e.clientY-drag.y;
      if(Math.abs(dx)+Math.abs(dy)>5)drag.moved=true;
      goal=drag.start+dx*tau/canvas.clientWidth;
      tilt=Math.max(-.05,Math.min(.06,dy*.7/canvas.clientWidth));request()
    };
    let wasDrag = false;
    canvas.onpointerup = () => {wasDrag = !!drag?.moved};
    canvas.onclick = e => {if (!wasDrag || e.detail === 0) toggleBox();wasDrag=false};
    canvas.onlostpointercapture=()=>{drag=null;yaw=wrap(yaw);home()};
    canvas.onkeydown=e=>{
      if(e.key==='ArrowLeft'||e.key==='ArrowRight')goal+=(e.key==='ArrowLeft'?-1:1)*pi/6;
      else if(e.key==='Home')home();
      else if(e.key==='Enter'||e.key===' '){if(!e.repeat)toggleBox()}
      else return;
      e.preventDefault();request()
    };
    $('turn').onclick = () => {
      if (media.matches || paused) goal += pi/2;
      else if (!spin) {
        spin = {start: wrap(yaw), elapsed: 0};
        goal = tilt = 0;
      }
      request();
    };
    canvas.onblur=home;
    $('pause').onclick=()=>setPause(!paused);
    media.onchange=()=>setPause(media.matches);
    document.addEventListener('visibilitychange',request);
    new ResizeObserver(resize).observe(canvas);
    new IntersectionObserver(([e])=>{inView=e.isIntersecting;request()}).observe(canvas);
    canvas.addEventListener('webglcontextlost',()=>{inView=false;fallback()},{once:true});
    viewer = {
      toggle() {pendingBurst=expanded;request()}
    };
    resize();setPause(paused)
  }
  try {
    await makeScene();
  } catch {
    fallback();
  }
})();
