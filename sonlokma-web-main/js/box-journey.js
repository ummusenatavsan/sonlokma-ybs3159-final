// Kaydırma mesafesi tek zaman çizelgesidir. Geri kaydırınca bütün hareketler tersine döner.
(() => {
  'use strict';
  const story = document.querySelector('.box-journey__story');
  if (!story) return;
  const stage = story.querySelector('.box-journey__stage');
  const art = story.querySelector('.journey-art');
  const canvas = art.querySelector('canvas');
  const scenes = [...stage.querySelectorAll('.box-journey__scene')];
  const motion = matchMedia('(prefers-reduced-motion: no-preference) and (min-height: 620px), (prefers-reduced-motion: no-preference) and (min-width:850px) and (min-height:560px)');
  const chapters = [
    ['Fikir','Bandırma • Gün sonu','M9 18h6m-5 3h4M8 15c0-2-3-3-3-7a7 7 0 0 1 14 0c0 4-3 5-3 7zM12 12V9'],
    ['Kutu','Yerel işletmeler','M3 7l9-5 9 5-9 5zM3 7v10l9 5 9-5V7m-9 5v10M7 5l10 5'],
    ['Lezzet','Öğrenci fırsatları','M3 12h18M4 12a8 8 0 0 1 16 0M2 16h20l-3 4H5zM12 4V2M8 9l1-1m5-1 1 1'],
    ['Paylaşım','Askıda Paket','M12 21 3 12C-3 4 7-1 12 6 17-1 27 4 21 12Z'],
    ['Teslim','Öğrenciye ulaştı','M4 8h16l1 13H3zM8 9V6a4 4 0 0 1 8 0v3M9 15l2 2 4-4']
  ];
  const nav = document.createElement('nav');
  nav.className = 'journey-map';
  nav.setAttribute('aria-label','Kutunun yolculuğunda bir adım seç');
  function jump(index) {
    const bounds = story.getBoundingClientRect();
    const start = scrollY + bounds.top - parseFloat(getComputedStyle(stage).top);
    const distance = bounds.height - stage.offsetHeight;
    window.scrollTo({top:start + (index+.15)/4.3*distance,behavior:'smooth'});
  }
  function setupSteps() {
    chapters.forEach(([label,kicker,path],index)=>{
      const icon = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="'+path+'"/></svg>';
      const button = document.createElement('button');
      button.type = 'button';
      button.innerHTML = icon + label;
      button.setAttribute('aria-controls', scenes[index].getAttribute('aria-labelledby'));
      button.onclick = () => jump(index);
      nav.append(button);
      const eyebrow = document.createElement('div');
      eyebrow.className='journey-stop';
      eyebrow.innerHTML=icon+kicker;
      scenes[index].prepend(eyebrow);
    });
    const action = document.querySelector('.box-journey__end a').cloneNode(true);
    action.classList.add('journey-action');
    scenes.at(-1).append(action);
    stage.append(nav);
  }
  function load(path) {
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=path;script.onload=resolve;script.onerror=reject;
      document.head.append(script);
    });
  }

  // Katalogdaki Tatlı Sürpriz'in katlı pasta, ekler ve kurabiye modelleri.
  function makeDesserts({T,pivot,pastries,mesh,random,paint,texture,paper}) {
    const tray=new T.Group();
    pivot.add(tray);
    const tau=2*Math.PI;
    const grain=texture(paint(256,256,(ctx,w,h)=>{
      ctx.fillStyle='#eee0d3';ctx.fillRect(0,0,w,h);paper(ctx,w,h,91);
    }));
    function finish(color,roughness=.72,bump=0){
      const params={color,roughness};
      if(bump)Object.assign(params,{map:grain,bumpMap:grain,bumpScale:bump});
      return new T.MeshStandardMaterial(params);
    }
    const sponge=finish(0x75351e,.86,3.3),cream=finish(0xd7996d,.7,.4);
    const glaze=finish(0x481a13,.23), dark=finish(0x31100b,.42), butter=finish(0xffb04b,.65,1.5);
    const sugar=finish(0xfff4db),jam=finish(0xcd1427,.19),nut=finish(0xcad34e);
    const ball=new T.SphereGeometry(1,32,20);
    function oval(parent,mat,x,y,z,a,b,c){
      const item=mesh(parent,ball,mat,x,y,z);
      item.scale.set(a,b,c);
      return item;
    }
    function place(x,y,z,angle) {
      const g=new T.Group();
      g.position.set(x,y,z);
      g.userData.angle=angle;
      tray.add(g);
      pastries.push(g);
      return g;
    }
    // Üst malzemeler, her tatlıyla birlikte tek bir grup olarak hareket eder.
    const chip=new T.DodecahedronGeometry(1);
    const palette=[0x9e552d,0x522111,0xffcf69,0x98a536,0xfff6e6].map(c=>new T.Color(c));
    function sprinkle(g,n,pose) {
      const bits=new T.InstancedMesh(chip,sugar,n);
      const dummy=new T.Object3D();
      for(let i=0;i<n;i++){
        const [x,y,z,r,color]=pose();
        dummy.position.set(x,y,z);
        dummy.rotation.set(random()*tau,random()*tau,random()*tau);
        dummy.scale.set(r,r*.75,r*1.5);
        dummy.updateMatrix();
        bits.setMatrixAt(i,dummy.matrix);
        bits.setColorAt(i,palette[color]);
      }
      g.add(bits);
    }
    const slice=new T.Shape();
    slice.moveTo(0,-147);
    slice.lineTo(57,112);
    slice.quadraticCurveTo(0,129,-57,112);
    slice.closePath();
    for(const sign of [-1,1]){
      const g=place(-118+sign*55,-65,-103,sign*-.12);
      for(const [y,h,mat] of [[0,33,sponge],[36,9,cream],[48,33,sponge],[84,9,cream],[96,29,sponge],[128,9,glaze]]){
        const layer=new T.ExtrudeGeometry(slice,{depth:h,bevelThickness:2,bevelSize:2,bevelSegments:3});
        mesh(g,layer,mat,0,y,0).rotation.x=-Math.PI/2;
      }
      sprinkle(g,84,()=>[(random()-.5)*72,141+random()*6,random()*51-96,1+random()*3,random()>.5?0:1]);
      oval(g,sugar,0,143,-25,21,8,21);
      oval(g,jam,0,155,-25,14,13,14);
      for(let i=0;i<10;i++){
        const curl=new T.TorusGeometry(6+random()*5,1.9,5,14,4.4);
        const roll=mesh(g,curl,i%2?dark:sponge,(random()-.5)*70,149,random()*42-94);
        roll.rotation.set(random(),random()*tau,random()*tau);
      }
    }
    for(let j=0;j<3;j++){
      const g=place(43+80*j,-11,-99,-.045+j*.035);
      for(let k=0;k<12;k++){
        const theta=k*tau/12;
        oval(g,butter,22*Math.cos(theta),17*Math.sin(theta),0,15,16,140);
      }
      oval(g,cream,0,14,0,37,15,137);
      oval(g,butter,0,31,0,38,25,142);
      oval(g,glaze,0,45,0,37,23,140);
      for(let k=0;k<5;k++) {
        const z=(random()-.5)*170;
        oval(g,glaze,(k%2?1:-1)*30,37,z,5,12+random()*9,6);
      }
      sprinkle(g,88,()=>{
        const x=18*(random()-.5),z=(random()-.5)*129;
        return [x,45+23*Math.sqrt(1-(x/37)**2-(z/140)**2),z,1.5+random()*2,random()>.52?2:3];
      });
    }
    const biscuit=new T.CylinderGeometry(58,56,32,48);
    const fluted=new T.SphereGeometry(1,112,32);
    const pos=fluted.attributes.position;
    for(let k=0;k<pos.count;k++){
      const x=pos.getX(k),y=pos.getY(k),z=pos.getZ(k);
      const wave=1+.13*Math.cos(11*Math.atan2(x,z)+3*y);
      pos.setXYZ(k,x*wave,y*(.78+.22*wave),z*wave);
    }
    fluted.computeVertexNormals();
    for(const [x,z,y,angle] of [[-176,107,-13,.15],[-55,103,-14,-.06],[-130,189,27,-.06]]){
      const g=place(x,y,z,.05);
      g.rotation.z=angle;
      mesh(g,biscuit,butter);
      mesh(g,new T.TorusGeometry(42,17,18,56),butter,0,17).rotation.x=Math.PI/2;
      oval(g,jam,0,18,0,29,10,29);
      sprinkle(g,320,()=>{
        const a=tau*random(),r=29+27*random();
        return [r*Math.cos(a),17+Math.sqrt(289-(r-42)**2),r*Math.sin(a),.6+random()*.95,4];
      });
    }
    for(const [x,z,y] of [[67,111,-12],[176,121,-9],[110,190,25],[-6,195,22]]){
      const g=place(x,y,z,random());
      mesh(g,fluted,butter).scale.set(57,42,57);
      oval(g,nut,0,40,0,15,3,15);
      sprinkle(g,48,()=>[(random()-.5)*22,41+random()*4,(random()-.5)*22,1.5+random()*2,random()>.4?3:2]);
    }
    const liner=new T.PlaneGeometry(500,532,80,80);
    const points=liner.attributes.position, colors=[];
    for(let k=0;k<points.count;k++){
      const x=points.getX(k),z=points.getY(k);
      const edge=Math.max(Math.abs(x)/250,Math.abs(z)/266);
      const ripple=Math.sin(.08*x+.061*z)+.4*Math.sin(z*.19);
      const y=-68+edge**9*(100+11*ripple);
      points.setXYZ(k,x,y,z);
      const shade=.16+.72*edge**6+.035*ripple;
      colors.push(shade,shade*.81,shade*.6);
    }
    liner.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    mesh(tray,liner,new T.MeshBasicMaterial({vertexColors:true,map:grain,side:T.DoubleSide}));
    return tray;
  }



  function build(T,logo) {
    const renderer = new T.WebGLRenderer({canvas,alpha:true,antialias:true,powerPreference:'low-power'});
    const scene = new T.Scene();
    const camera = new T.OrthographicCamera(-500,500,450,-450,1,6000);
    camera.position.z=2600;
    const box=createSonLokmaBox(renderer,logo,scene,makeDesserts);
    const {pivot,walls,floor,tray,pastries,hinge,X,Y,mesh,random,paint,texture,kraft}=box;
    scene.add(pivot);
    stage.style.setProperty('--fiber','url('+box.noise.toDataURL()+')');
    const {smoothstep:s,lerp}=T.MathUtils;
    const half=Math.PI/2;

    // Her kanadı kendi kırım çizgisinden katla. Kapak arka duvarı izler.
    const folds=walls.map((wall,i)=>{
      const fold=new T.Group();
      fold.position.set(wall.position.x,-Y,wall.position.z);
      pivot.add(fold);
      fold.add(wall);
      wall.position.set(0,Y,0);
      if(i===1) {
        fold.add(hinge);
        hinge.position.set(0,2*Y,-3);
      }
      return fold;
    });
    // Köşelerdeki kulaklar yan duvarlar kapanmadan önce içeri kıvrılır.
    const tabs=[];
    const outline=new T.Shape();
    outline.moveTo(0,0);outline.lineTo(78,15);
    outline.quadraticCurveTo(94,20,94,36);outline.lineTo(94,142);
    outline.quadraticCurveTo(94,158,78,162);outline.lineTo(0,180);outline.closePath();
    const tabGeo=new T.ExtrudeGeometry(outline,{depth:3,bevelEnabled:false});
    const tabMat=new T.MeshBasicMaterial({color:0xe39a5b});
    for(const i of [0,1])for(const side of [-1,1]){
      const tab=mesh(folds[i],tabGeo,tabMat,side*(X-8),3,-1.5);
      tab.scale.x=side;
      tabs.push({tab,dir:side*(i===0?1:-1)});
    }
    const sidePrint=texture(paint(768,256,(ctx,w,h)=>{
      ctx.drawImage(kraft.image,0,0,w,h);
      for(const [r,c] of [[182,'#ffae18'],[121,'#ce4126'],[68,'#541436']]){
        ctx.fillStyle=c;
        for(const x of [0,w]){
          ctx.beginPath();ctx.arc(x,0,r,0,Math.PI*2);ctx.fill();
        }
      }
      ctx.strokeStyle='#77301188';ctx.lineWidth=3;
      ctx.setLineDash([12,8]);ctx.strokeRect(6,6,w-12,h-12);
    }));
    const flap=new T.MeshBasicMaterial({map:sidePrint});
    walls[0].material[5]=walls[1].material[4]=walls[2].material[0]=walls[3].material[1]=flap;
    const printed = texture(paint(768,768,(ctx,w,h)=>{
      ctx.drawImage(kraft.image,0,0,w,h);
      ctx.strokeStyle='#84402588';ctx.lineWidth=4;
      ctx.setLineDash([14,10]);ctx.strokeRect(16,16,w-32,h-32);
      ctx.drawImage(logo,165,145,438,438);
      ctx.fillStyle='#4a2848';ctx.font='800 92px "Baloo 2"';ctx.textAlign='center';
      ctx.fillText('SonLokma',384,651);
    }));
    floor.material=Array(6).fill(box.inside);
    floor.material[2]=new T.MeshBasicMaterial({map:printed});
    const insideLid = texture(paint(768,768,(ctx,w,h)=>{
      ctx.drawImage(kraft.image,0,0,w,h);
      for(const [r,c] of [[260,'#ffac29'],[181,'#ce4126'],[91,'#4a2848']]){
        ctx.fillStyle=c;
        for(const [x,y] of [[0,h],[w,0]]){
          ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
        }
      }
      ctx.lineWidth=5;ctx.strokeStyle='#79422988';ctx.setLineDash([16,10]);ctx.strokeRect(20,20,w-40,h-40);
    }));
    hinge.children[0].material[3]=new T.MeshBasicMaterial({map:insideLid});
    const targets = pastries.map(p=>p.position.clone());
    const paper=tray.children.at(-1);
    const pieces = new T.Group();
    scene.add(pieces);

    // Paylaşma bölümünde paketten yükselen kalpler.
    const heart=new T.Shape();
    heart.moveTo(0,-.91);
    heart.bezierCurveTo(-.24,-.68,-1.02,-.16,-1,.37);
    heart.bezierCurveTo(-.99,.99,-.32,1.1,0,.62);
    heart.bezierCurveTo(.32,1.1,.99,.99,1,.37);
    heart.bezierCurveTo(1.02,-.16,.24,-.68,0,-.91);
    const heartGeo=new T.ExtrudeGeometry(heart,{depth:.21,bevelSize:.1,bevelThickness:.13,bevelSegments:5});
    heartGeo.center();
    const hearts=[0xff5133,0xffb522,0xff8870].map(c=>
      mesh(pieces,heartGeo,new T.MeshStandardMaterial({color:c,roughness:.35})));
    const paperGeo=new T.BoxGeometry(1,1,.16);
    const gold=[0xffbd27,0xff712e,0xffedd3,0xe54325].map(color=>new T.MeshBasicMaterial({color}));
    const sparks=Array.from({length:48},(_,i)=>({
      obj:mesh(pieces,paperGeo,gold[i%4]),phase:random()*6.28, speed:.65+random()*.5,
      size:6+random()*10
    }));
    function details(t) {
      hearts.forEach((h,i)=>{
        const a=s(t,2.35+i*.09,2.97+i*.01),b=s(t,3.12,3.62);
        h.visible=a>0&&b<1;
        h.scale.setScalar([55,32,24][i]*a*(1-b));
        h.position.set([12,-126,125][i]*a,30+a*[220,165,179][i]+b*125,720);
        h.rotation.set(-.22,Math.sin(t*4+i)*.42,[.16,.42,-.37][i]);
      });
      const burst=s(t,3.61,4.09);
      sparks.forEach(({obj,phase,speed,size},i)=>{
        const r=(362+burst*104)*speed;
        const a=phase+t*.26;
        obj.position.set(Math.cos(a)*r,Math.sin(a)*r*.82-48*burst*burst,580);
        obj.rotation.set(phase+t,2*a,t*2+phase);
        const k=i%4===0?.43:burst;
        obj.scale.set(size*k,size*k*1.88,3);
        obj.visible=k>0;
      });
    }
    const tip=new T.Vector3();
    const bounds=new T.Box3();
    const center=new T.Vector3(),span=new T.Vector3();
    function frame() {
      pivot.scale.setScalar(1);pivot.position.set(0,0,0);
      pivot.updateMatrixWorld(true);bounds.makeEmpty();
      for(const obj of [...walls,hinge.children[0],floor]) {
        const {width,height,depth}=obj.geometry.parameters;
        for(const x of [-.5,.5])for(const y of [-.5,.5])for(const z of [-.5,.5]){
          tip.set(x*width,y*height,z*depth).applyMatrix4(obj.matrixWorld);
          bounds.expandByPoint(tip);
        }
      }
      bounds.getCenter(center);bounds.getSize(span);
      const scale=Math.min(828/span.x,722/span.y,1.26);
      pivot.scale.setScalar(scale);
      pivot.position.copy(center).multiplyScalar(-scale);
    }
    let last=-1;
    return t=>{
      const size=Math.min(1450,Math.round(canvas.clientWidth*Math.min(devicePixelRatio+0.45,2)));
      if(!size || (canvas.width===size && t===last))return;
      last=t;
      if(canvas.width!==size)renderer.setSize(size,Math.round(size*.9),false);
      for(const {tab,dir} of tabs)tab.rotation.y=dir*half*s(t,.12,.67);
      folds[0].rotation.x=half*(1-s(t,.21,.75));
      folds[1].rotation.x=-half*(1-s(t,.09,.69));
      folds[2].rotation.z=half*(1-s(t,.46,.91));
      folds[3].rotation.z=-half*(1-s(t,.50,.96));
      const close=s(t,3.17,3.95);
      hinge.rotation.x=-lerp(half,3.42,s(t,.09,.69))*(1-close);
      pivot.rotation.set(.85-.25*s(t,0,1)+.11*s(t,1.6,2.2)-.17*s(t,2.3,3)+.25*close,
        -.04-.36*s(t,0,1)+.7*s(t,1.4,2.86)-.61*s(t,2.8,4),
        -.42+.45*s(t,0,1)+.07*Math.sin(t*2.9),'ZXY');
      paper.visible=t>1.04;
      paper.scale.setScalar(s(t,1.04,1.29));
      tray.position.y=47*(1-s(close,.48,.86));
      pastries.forEach((pastry,i)=>{
        const start=1.1+i*.57/(pastries.length-1);
        const a=s(t,start,start+.285);
        pastry.visible=a>0;
        pastry.position.copy(targets[i]);
        pastry.position.y+=285*(1-a)+12*Math.sin(Math.PI*s(t,start+.285,start+.33));
        pastry.rotation.x=(1-a)*.45;
        pastry.rotation.y=pastry.userData.angle+(1-a)*(i%2?1:-1);
        pastry.scale.setScalar(s(a,0,.36));
        if(i<2)pastry.scale.y*=.89;
      });
      frame();details(t);
      renderer.render(scene,camera);
    };
  }

  let render, request=0, loading=false, active=-1;
  function draw() {
    request=0;
    if(!story.classList.contains('is-live'))return;
    const rect=story.getBoundingClientRect();
    const distance=rect.height-stage.offsetHeight;
    const ratio=(parseFloat(getComputedStyle(stage).top)-rect.top)/distance;
    const t=Math.max(0,Math.min(4,4.3*ratio-.15));
    const index=Math.round(t);
    if(index!==active){
      active=index;
      scenes.forEach((section,i)=>{
        section.style.removeProperty('opacity');
        section.toggleAttribute('data-current',i===index);
        nav.children[i].toggleAttribute('data-past',i<index);
        if(i===index)nav.children[i].setAttribute('aria-current','step');
        else nav.children[i].removeAttribute('aria-current');
      });
    }
    nav.style.setProperty('--travel',t/4);
    const d=index-t;
    scenes[index].style.opacity=1-.08*THREE.MathUtils.smoothstep(Math.abs(d),.29,.51);
    scenes[index].style.transform='translateY('+d*45+'px)';
    render(t);
  }
  function queue() {if(!request)request=requestAnimationFrame(draw)}
  function restore() {
    story.classList.remove('is-live');
    art.hidden=true;
    scenes.forEach(el=>{el.style.removeProperty('opacity');el.style.removeProperty('transform')});
    window.removeEventListener('scroll',queue);
    window.removeEventListener('resize',queue);
  }
  async function init() {
    if(!motion.matches)return restore();
    if(loading)return;
    if(!render){
      loading=true;
      try {
        const local=location.protocol==='file:';
        await Promise.all([load('assets/vendor/three/three.js'),load('js/sonlokma-box.js'),
          local ? load('data/anasayfa-dokular.js') : null,document.fonts.load('800 92px "Baloo 2"')]);
        const path=document.querySelector('.site-header .brand img').getAttribute('src');
        const logo=new Image();
        logo.src=local?globalThis.sonLokmaDokular[path]:path;
        await logo.decode();
        render=build(window.THREE,logo);
        setupSteps();
        canvas.addEventListener('webglcontextlost',restore);
      } catch (error) {
        console.warn('Kutu yolculuğu görsellerle gösteriliyor.',error);
        return restore();
      } finally {loading=false}
    }
    if(!motion.matches)return;
    art.hidden=false;
    story.classList.add('is-live');
    window.addEventListener('scroll',queue,{passive:true});
    window.addEventListener('resize',queue);
    draw();
  }
  motion.addEventListener('change',init);
  init();
})();
