// Ortak karton ve baskılar. Hakkımızda sahnesi kendi tatlı modellerini ekler.
function createSonLokmaBox(renderer, logo, scene, fillTray) {
  'use strict';
  const T = window.THREE;
  const pivot = new T.Group();
  const pastries = [], walls = [];
  let state=706019;
  function random(){state=(Math.imul(1664525,state)+1013904223)>>>0;return state/4294967296}
  function paint(w,h,draw){
    const node=document.createElement('canvas');node.width=w;node.height=h;
    draw(node.getContext('2d'),w,h);return node
  }
  function paper(ctx,w,h,amount){
    const img=ctx.getImageData(0,0,w,h);
    for(let i=0;i<img.data.length;i+=4){
      const d=(random()+random()-1)*amount;
      for(let j=0;j<3;j++)img.data[i+j]+=d;
    }
    ctx.putImageData(img,0,0)
  }
  const noise=paint(170,170,(ctx,w,h)=>{ctx.fillStyle='#888';ctx.fillRect(0,0,w,h);paper(ctx,w,h,240)});
    const pi=Math.PI,tau=2*pi,V=(...a)=>new T.Vector3(...a);
    const mesh=(parent,geo,mat,x=0,y=0,z=0)=>{
      const obj=new T.Mesh(geo,mat);obj.position.set(x,y,z);parent.add(obj);return obj
    };
    const key=new T.DirectionalLight(0xfff3d9,2.25);key.position.set(-2,4,3);
    const rim=new T.DirectionalLight(0xffa464,2.8);rim.position.set(2,3,-4);
    scene.add(key,rim,new T.HemisphereLight(0xfff3dd,0xeaaa8d,1.54));
    function texture(img){
      const map=new T.Texture(img);map.colorSpace=T.SRGBColorSpace;map.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());map.needsUpdate=true;return map
    }
    const kraft=texture(paint(1024,340,(ctx,w,h)=>{
      const g=ctx.createLinearGradient(0,0,0,h);g.addColorStop(0,'#ffc187');g.addColorStop(1,'#c17842');
      ctx.fillStyle=g;ctx.fillRect(0,0,w,h);paper(ctx,w,h,25);
      for(let i=0;i<11000;i++){
        ctx.fillStyle=random()>.5?'#62240420':'#fff2d62c';ctx.fillRect(random()*w,random()*h,random()*5,random()*2);
      }
    }));
    const mark=paint(1024,340,(ctx,w,h)=>{
      ctx.drawImage(kraft.image,0,0);
      for(const [x,y,c,r] of [[0,h,'#fd9827',224],[0,h,'#e64a23',165],[0,h,'#651837',95],[w,h,'#ffae18',220],[w,h,'#cc3e16',155],[w,h,'#541436',100]]){
       ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
      }
      ctx.drawImage(logo,132,42,237,237);
      ctx.font='800 114px "Baloo 2"';
      ctx.fillStyle='#c4422a';ctx.fillText('Son',370,216);
      ctx.fillStyle='#501534';ctx.fillText('Lokma',370+ctx.measureText('Son').width,216);
    });
    const sideMat=new T.MeshBasicMaterial({map:kraft,color:0xdfc1ad,side:T.DoubleSide});
    const brandMat=new T.MeshBasicMaterial({map:texture(mark),side:T.DoubleSide});
    // Aynı ölçüler kutu ağzını, fotoğraf yüzeyini ve kapak eksenini tanımlar.
    const X = 259.5, Y = 93, Z = 278;
    // Kartonun dört duvarı, iç astarı ve kesim kenarları ortak.
    const edge = new T.MeshBasicMaterial({ color: 0xffd59d });
    const inside = new T.MeshBasicMaterial({ map: kraft, color: 0xbf8869 });
    const wall = (x,z,w,d,faces) => walls.push(mesh(pivot, new T.BoxGeometry(w,2*Y,d),faces,x,0,z));
    wall(0,Z-3,2*X,6,[sideMat,sideMat,edge,sideMat,brandMat,inside]);
    wall(0,3-Z,2*X,6,[sideMat,sideMat,edge,sideMat,inside,brandMat]);
    for (const sign of [-1,1]) {
      wall(sign*(X-3),0,6,2*Z-12,[sideMat,sideMat,edge,sideMat,sideMat,sideMat]);
    }
    const floor = mesh(pivot,new T.BoxGeometry(2*X,5,2*Z),inside,0,2.5-Y,0);

    // Fırın paketi. Aynı yüzey denklemleri hamuru ve üzerine yerleşen
    // susam, çörek otu ve dereotunun konumlarını belirler.
    function bakery() {
      const tray = new T.Group();
      pivot.add(tray);
      const {sin,cos,abs,pow} = Math;
      const clamp = x => Math.max(0,Math.min(1,x));
      const grain = texture(paint(256,256,(ctx,w,h)=>{
        ctx.fillStyle='#eee';ctx.fillRect(0,0,w,h);paper(ctx,w,h,57);
      }));
      grain.wrapS = grain.wrapT = T.RepeatWrapping;
      grain.repeat.set(2,1);
      const crust = new T.MeshStandardMaterial({
        vertexColors:true, map:grain, bumpMap:grain, bumpScale:.36, roughness:.31
      });
      const pieces = [];
      const seedGeometry = new T.SphereGeometry(1,6,4);
      const seedFinish = new T.MeshStandardMaterial({roughness:.69});
      const grainPose = new T.Object3D(), up = V(0,1,0);

      const sample = (x,z,y,rx,rz,ry,angle,tilt,type,phase) => {
        const rotation = new T.Euler(tilt,angle,0,'YXZ');
        const ring = type !== 'dill', simit = type === 'simit';
        const inner = simit ? .738 : .56;
        function surface(u,v,paintColor) {
          const a = tau*u, b = ring ? tau*v : pi*(v-.5);
          const twist = (simit?12:5)*a + 2*b + phase;
          const fold = ring ? pow(.5+.5*cos(twist),3) :
            pow(.5+.5*cos(15*cos(a)*cos(b)+3*sin(a)*cos(b)),5)*clamp(sin(b));
          const px = cos(a)*cos(b), pz = sin(a)*cos(b);
          const noise = ring
            ? sin(5*a+phase)*cos(4*b)+.45*cos(13*a-7*b)+.24*sin(37*a+13*b)
            : sin(6*px+phase)*cos(8*pz)+.32*cos(17*px-14*pz)+.12*sin(33*px+38*pz);
          const r = 1 + .035*noise - (simit ? .115 : ring ? .22 : .036)*fold;
          const radius = ring ? inner + (1-inner)*cos(b)*r : cos(b)*r;
          const point = V(rx*cos(a)*radius,ry*sin(b)*r,rz*sin(a)*radius);
          if (paintColor) {
            const flecks = ring ? .09*sin(23*a+5*b)+.065*cos(36*a+20*b)
              : .11*sin(20*px+12*pz)*cos(23*pz)+.05*sin(50*px-37*pz);
            const toast = clamp(-.16 + 1.12*sin(b) + .12*noise + flecks
              - (simit ? .12 : ring ? .64 : .115)*fold + .11*(random()-.5));
            const light = simit ? 0xe89948 : 0xffdb92;
            const mid = simit ? 0xb94c12 : 0xff9226;
            const dark = simit ? 0x893208 : ring ? 0x8b2c07 : 0xbd530e;
            paintColor.setHex(light).lerp(new T.Color(mid),clamp(toast*2))
              .lerp(new T.Color(dark),clamp(2*toast-1));
          }
          return point.applyEuler(rotation).add(V(x,y,z));
        }
        pieces.push({surface,ring,simit,x,z,y,rx,rz,ry,inner,rotation});
      };
      sample(-107,-139,2,139,133,39,-.09,.34,'simit',1);
      sample(-108,5,8,139,125,37,.07,.42,'simit',4);
      sample(145,-148,23,99,107,55,.33,.15,'acma',2);
      sample(151,73,18,96,119,58,-.09,.24,'acma',4);
      sample(46,-13,25,62,82,52,-.25,.14,'dill',.8);
      sample(-147,167,24,78,96,57,-.32,.09,'dill',2.5);
      sample(5,168,24,72,95,56,-.45,.11,'dill',1);
      const localPoint = V();
      for (const item of pieces) item.inv = new T.Quaternion().setFromEuler(item.rotation).invert();
      function shade(p,self) {
        let ao = .19 + .81*clamp((p.y+25)/62);
        for (const other of pieces) {
          if (other === self) continue;
          const {x,y,z,rx,ry,rz,ring,inner,inv} = other;
          localPoint.set(p.x-x,p.y-y,p.z-z).applyQuaternion(inv);
          let radius = Math.hypot(localPoint.x/rx,localPoint.z/rz);
          if (ring) radius = (radius-inner)/(1-inner);
          const distance = Math.hypot(radius,localPoint.y/ry);
          ao *= .21 + .79*clamp((distance-.92)*1.35);
        }
        return ao;
      }
      for (const item of pieces) {
        const {surface,ring,simit} = item;
        const geo = new T.PlaneGeometry(1,1,144,64);
        const {position,uv,normal} = geo.attributes;
        const colors = new T.BufferAttribute(new Float32Array(position.count*3),3);
        const col = new T.Color();
        function outward(u,v) {
          const s = ring ? v : Math.max(.001,Math.min(.999,v));
          const dv = surface(u,s+.0001).sub(surface(u,s-.0001));
          const du = surface(u+.0001,s).sub(surface(u-.0001,s));
          return dv.cross(du).normalize();
        }
        for(let k=0;k<position.count;k++){
          const u = uv.getX(k), v = uv.getY(k);
          const p = surface(u,v,col);
          p.toArray(position.array,k*3);
          outward(u,v).toArray(normal.array,k*3);
          col.multiplyScalar(shade(p,item)).toArray(colors.array,k*3);
        }
        // Parametrik yüzeyin dış yönü düzlemin tersidir.
        const indices = geo.index.array;
        for(let n=0;n<indices.length;n+=3) {
          const tmp=indices[n];indices[n]=indices[n+1];indices[n+1]=tmp;
        }
        geo.setAttribute('color',colors);
        const pastry = new T.Group();
        pastry.position.set(item.x,item.y,item.z);
        tray.add(pastry);
        pastries.push(pastry);
        mesh(pastry,geo,crust,-item.x,-item.y,-item.z);
        const n = simit ? 2650 : ring ? 105 : 330;
        const seeds = new T.InstancedMesh(seedGeometry,seedFinish,n);
        seeds.position.copy(pastry.position).negate();
        pastry.add(seeds);
        for(let j=0;j<n;j++){
          const u = random(), v = simit ? .48*random()+.01 :
            ring ? .25+.15*(random()-.5) : .59+.37*random();
          const p = surface(u,v), direction = outward(u,v);
          grainPose.position.copy(p).addScaledVector(direction,simit?.8:.35);
          grainPose.quaternion.setFromUnitVectors(up,direction);
          grainPose.rotateY(random()*pi);
          if (simit) grainPose.scale.set(1.55,.98,3.1+random());
          else if (ring) grainPose.scale.set(1.45,1,2.4);
          else grainPose.scale.set(.74,.5,1.8+random()*2.5);
          grainPose.updateMatrix();
          seeds.setMatrixAt(j,grainPose.matrix);
          col.setHex(simit ? (random()>.4?0xffd08a:0xe79a48) : ring?0x23130a:0x505c18);
          seeds.setColorAt(j,col.multiplyScalar(shade(p,item)*(.68+random()*.5)));
        }
      }

      // Pişirme kâğıdının kıvrımları köşelerde yukarı döner.
      const paperGeo = new T.PlaneGeometry(498,528,100,100);
      const pos=paperGeo.attributes.position, colors=[];
      for(let k=0;k<pos.count;k++){
        const x=pos.getX(k),z=pos.getY(k);
        const t=Math.max(abs(x)/249,abs(z)/264);
        const wave=sin(x*.09+z*.05)+.6*cos(z*.13-x*.04);
        const y=-65+pow(t,8)*(102+10*wave);
        pos.setXYZ(k,x,y,z);
        const col=new T.Color(0xffe3b1).multiplyScalar(shade(V(x,y,z),null)*(.9+.09*wave));
        colors.push(col.r,col.g,col.b);
      }
      paperGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));
      paperGeo.computeVertexNormals();
      mesh(tray,paperGeo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide,map:grain}));
      return tray;
    }


    const tray = fillTray ? fillTray({T,pivot,pastries,mesh,random,paint,texture,paper}) : bakery();
    const coverArt=texture(paint(1024,1100,(ctx,w,h)=>{
      ctx.drawImage(kraft.image,0,0,w,h);
      ctx.fillStyle='#ffe1974a';ctx.fillRect(0,0,w,h);
      for(const [x,y,c,r] of [[0,0,'#ffb828',285],[0,0,'#f05128',216],[0,0,'#5b1736',123],[w,h,'#ffbd25',345],[w,h,'#e64124',258],[w,h,'#601634',166]]){
        ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,tau);ctx.fill()
      }
      ctx.drawImage(logo,281,172,462,462);
      ctx.fillStyle='#501834';ctx.textAlign='center';ctx.font='800 166px "Baloo 2"';ctx.fillText('SonLokma',512,755);
      ctx.font='800 38px "Nunito Sans"';ctx.fillText('Günün sonunda, güzel bir fırsat.',512,845);
      ctx.strokeStyle='#5b2a2540';ctx.lineWidth=4;ctx.strokeRect(12,12,w-24,h-24)
    }));
    const lidPrint=new T.MeshBasicMaterial({map:coverArt});
    // Kapağın yerel z=0 çizgisi kutunun arka kenarıdır. Baskı ve iç
    // yüzey aynı katı parçayla birlikte yalnızca bu çizgi etrafında döner.
    const hinge = new T.Group();
    hinge.position.set(0, Y, -Z);
    pivot.add(hinge);
    const lining = new T.MeshBasicMaterial({ map: kraft });
    const depth = 2 * Z + 3, thickness = 7;
    mesh(hinge, new T.BoxGeometry(2 * X + 5, thickness, depth),
      [sideMat, sideMat, lidPrint, lining, sideMat, sideMat], 0, thickness/2, depth/2);

    return {pivot, walls, floor, tray, pastries, hinge, depth, X,Y,Z, kraft, lidPrint,
      inside, sideMat, edge, paint, texture, mesh, random, noise};
}
