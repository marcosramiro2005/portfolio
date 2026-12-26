// Edificio full stack: modelo y luces calculados en Blender, animación en Three.js
const $=s=>document.querySelector(s),carga=$('#carga');
// Si no hay WebGL o falla la carga, queda la imagen fija del edificio
const fallo=e=>{console.error(e);carga.hidden=false;carga.querySelector('b').textContent='';carga.querySelector('i').style.display='none';carga.querySelector('img').style.display='inline';$('#escena').style.display='none'};
try{
const T=await import('three');
T.ColorManagement.enabled=false;
const H=3.75,PIEZAS=['plaza','p0','p1','p2','p3','cabina','corazon','veleta','din'];
const lienzo=$('#escena'),quieto=matchMedia('(prefers-reduced-motion:reduce)');
const r=new T.WebGLRenderer({canvas:lienzo,antialias:true,alpha:true});
r.outputColorSpace=T.LinearSRGBColorSpace; // el sombreador ya entrega sRGB
const escena=new T.Scene(),cam=new T.PerspectiveCamera(18,1,1,220);
const lim=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),mix=(a,b,t)=>a+(b-a)*t,sua=t=>t*t*(3-2*t);
const rebote=t=>{t=lim(t);const a=1.70158;return 1+(a+1)*(t-1)**3+a*(t-1)**2}; // easeOutBack
const bote=t=>{t=lim(t);const n=7.5625,d=2.75;return t<1/d?n*t*t:t<2/d?n*(t-=1.5/d)*t+.75:t<2.5/d?n*(t-=2.25/d)*t+.9375:n*(t-=2.625/d)*t+.984375};

// ---- Carga: geometría en JSON y dos mapas de luz por pieza (día y noche)
let hechas=0;const paso=v=>{carga.style.setProperty('--p',(++hechas/(PIEZAS.length*3+2)*100)+'%');return v};
const json=n=>fetch(`torre/${n}.json`).then(x=>{if(!x.ok)throw Error(n);return x.json()}).then(paso);
const [colores,pivotes]=await Promise.all([json('colores'),json('pivotes')]),PARTES=Object.keys(pivotes),M={};
const comun={noche:{value:0},ocaso:{value:0},seg:{value:0}};
const matrices=PARTES.map(()=>new T.Matrix4());
const tex=n=>new T.TextureLoader().loadAsync(`torre/${n}.jpg`).then(t=>{t.colorSpace=T.NoColorSpace;t.anisotropy=8;return paso(t)});
await Promise.all(PIEZAS.map(async n=>{
  const [g,td,tn]=await Promise.all([json(n),tex(n),tex(n+'_n')]);
  const geo=new T.BufferGeometry(),col=new Float32Array(g.c.length*4),din=!!g.t;
  g.c.forEach((c,i)=>col.set(colores[c],i*4));
  const pos=Float32Array.from(g.p,(v,i)=>v/(i%3==2?-1000:1000)); // Blender es Z arriba; three, Y arriba
  geo.setAttribute('position',new T.BufferAttribute(pos,3));
  geo.setAttribute('uv',new T.BufferAttribute(Float32Array.from(g.u,v=>v/16384),2));
  geo.setAttribute('tinte',new T.BufferAttribute(col,4));geo.setIndex(g.i);
  if(din)geo.setAttribute('parte',new T.BufferAttribute(Float32Array.from(g.t),1));
  const mat=new T.ShaderMaterial({side:T.DoubleSide,defines:din?{DIN:PARTES.length}:{},
    uniforms:{luzD:{value:td},luzN:{value:tn},brillo:{value:0},m:{value:matrices},...comun},
    vertexShader:`attribute vec4 tinte;varying vec4 c;varying vec2 u;varying vec3 w;
      #ifdef DIN
      attribute float parte;uniform mat4 m[DIN];
      #endif
      void main(){c=tinte;u=uv;w=position;vec4 p=vec4(position,1.);
      #ifdef DIN
      p=m[int(parte+.5)]*p;
      #endif
      gl_Position=projectionMatrix*modelViewMatrix*p;}`,
    fragmentShader:`uniform sampler2D luzD,luzN;uniform float noche,ocaso,seg,brillo;varying vec4 c;varying vec2 u;varying vec3 w;
      float azar(vec3 p){return fract(sin(dot(p,vec3(12.9,78.2,37.7)))*43758.5);}
      void main(){vec3 d=texture2D(luzD,u).rgb,n=texture2D(luzN,u).rgb;d=d*d*4.*mix(vec3(1.),vec3(1.12,.78,.6),ocaso);n=n*n*4.;
      vec3 l=mix(d,n,noche),x=c.rgb*l*1.35;
      if(c.a>.5){x=c.rgb*mix(.75,1.,noche);
        if(max(c.r,c.g)>1.5&&w.x<-1.5&&w.y<3.)x*=.18+.95*step(.32,azar(floor(vec3(w.z/.07,(w.y-.17)/.225,seg*5.+w.z*2.))));}
      x+=c.rgb*brillo;x=x*(1.+x*.18)/(1.+x*.42);
      gl_FragColor=vec4(mix(x*12.92,1.055*pow(max(x,1e-5),vec3(1./2.4))-.055,step(.0031308,x)),1.);}`});
  M[n]=new T.Mesh(geo,mat);M[n].frustumCulled=false;escena.add(M[n]);
}));
const eje=(m,x,y,z)=>{m.geometry.translate(-x,-y,-z);m.position.set(x,y,z)}; // piezas que giran sobre su centro
const CY=3*H+1.45,VY=3*H+4.78;eje(M.corazon,.45,CY,-.25);eje(M.veleta,-1.95,VY,-1.95);

// ---- Paquetes de datos que recorren cables y tuberías
const curva=p=>new T.CatmullRomCurve3(p.map(([x,y,z])=>new T.Vector3(x,z,-y)));
const VIAS=[];
['#ff8d85','#9db8ff','#8dffc4','#fff0a8'].forEach((c,i)=>{const o=i*.13;VIAS.push({k:0,c,n:4,v:.16,l:curva([[-1.9,1.6-o,.5+.1*i],[-1.5,1.35-o,.1],[-.9+o,.6-o,.1],[-1+o,-.7-o*.6,.1],[-1.9,-1.05-o,.1],[-2.2,-1.1-o,.42],[-2.35,-1.12-o,.76]])})});
for(const i of[0,1]){const o=i*.12,z=H+.03;VIAS.push({k:1,c:'#fff3b0',n:3,v:.24,g:1.9,l:curva([[-1.6,.55-1.2*i,z+.1],[-1,.4-1.2*i,z+.09],[-.6,-.4-.6*i,z+.08],[-.3,-1.2-o,z+.08],[.2,-1.3-o,z+.08]])})}
const nP=VIAS.reduce((a,v)=>a+v.n,0),paq=new T.InstancedMesh(new T.IcosahedronGeometry(.05,1),new T.MeshBasicMaterial({color:'#fff'}),nP);
{let i=0;for(const v of VIAS)for(let j=0;j<v.n;j++)paq.setColorAt(i++,new T.Color(v.c))}paq.frustumCulled=false;escena.add(paq);

// ---- Palomas de día
const ala=new T.BufferGeometry();ala.setAttribute('position',new T.BufferAttribute(new Float32Array([0,0,.13,0,0,-.13,.42,.02,-.07, .42,.02,-.07,.3,.02,.09,0,0,.13]),3));
const cuerpo=new T.ConeGeometry(.075,.42,6);cuerpo.rotateX(Math.PI/2);
const mP=new T.MeshBasicMaterial({color:'#ffffff',side:T.DoubleSide}),mP2=new T.MeshBasicMaterial({color:'#d5dbe8',side:T.DoubleSide});
const aves=Array.from({length:7},(_,i)=>{const g=new T.Group(),a=new T.Mesh(ala,mP),b=new T.Mesh(ala,mP2);b.scale.x=-1;g.add(a,b,new T.Mesh(cuerpo,mP2));escena.add(g);return{g,a,b,f:i*.9,R:3.4+(i%3)*1.1,y:3*H+3.2+(i%4)*.75,v:.42+(i%3)*.05}});

// ---- Halos de las luces y luciérnagas de noche
const lz=(f,n=64)=>{const c=document.createElement('canvas');c.width=c.height=n;f(c.getContext('2d'),n);return new T.CanvasTexture(c)};
const halo=lz((g,n)=>{const q=g.createRadialGradient(n/2,n/2,0,n/2,n/2,n/2);q.addColorStop(0,'rgba(255,255,255,.9)');q.addColorStop(.25,'rgba(255,255,255,.3)');q.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=q;g.fillRect(0,0,n,n)});
const nube=(ps,tam,color)=>{const g=new T.BufferGeometry();g.setAttribute('position',new T.BufferAttribute(new Float32Array(ps.flat()),3));
  const m=new T.Points(g,new T.PointsMaterial({map:halo,size:tam,color,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));m.frustumCulled=false;escena.add(m);return m};
const bomb=[],z3=3*H+.03;
for(const [px,py] of[[-2.8,-2.8],[2.8,2.75]]){const a=py<0?[-2.15,1,z3+2.35]:[-1,2.15,z3+2.35],b=[px,py,z3+1.95];
  for(let i=1;i<16;i+=2){const t=i/16;bomb.push([mix(a[0],b[0],t),mix(a[2],b[2],t)-1.68*t*(1-t)-.06,-mix(a[1],b[1],t)])}}
const hBomb=nube(bomb,.75,'#ffc873'),hFar=nube([[5,1.52,2.3]],3.4,'#ffc873'),hCor=nube([[.75,CY+.1,.05]],5,'#ff4a3d');
const luc=Array.from({length:46},(_,i)=>({x:Math.sin(i*12.9)*4.6,y:3*H+.5+(i*.618%1)*4.6,z:Math.cos(i*7.3)*4.6,f:i})),hLuc=nube(luc.map(l=>[l.x,l.y,l.z]),.34,'#ffe9a0');

// ---- Corazoncitos
const fig=new T.Shape();fig.moveTo(0,-.5);fig.bezierCurveTo(-.9,.1,-.5,.65,0,.25);fig.bezierCurveTo(.5,.65,.9,.1,0,-.5);
const NC=48,mini=new T.InstancedMesh(new T.ShapeGeometry(fig,6),new T.MeshBasicMaterial({color:'#fff',side:T.DoubleSide}),NC);mini.frustumCulled=false;escena.add(mini);
const cors=Array.from({length:NC},(_,i)=>{mini.setColorAt(i,new T.Color(['#ff5a4d','#ff9d92','#ffc93c','#ffffff'][i%4]));return{t0:-9}});let sigC=0;
const estalla=(n,q)=>{for(let i=0;i<n;i++){const c=cors[sigC++%NC],a=Math.random()*6.28,f=.6+Math.random()*1.9;Object.assign(c,{t0:q+Math.random()*.15,x:.45,y:CY,z:-.25,vx:Math.cos(a)*f,vy:1.6+Math.random()*2.6,vz:Math.sin(a)*f,s:.16+Math.random()*.2})}};

// ---- Paradas: a qué altura mira la cámara, qué alto y ancho debe caber, inclinación y hora (0 día, 1 atardecer, 2 noche)
const PAR=[
 {id:'inicio',y:7.35,h:19.4,w:13,el:12,lift:0,hora:0,n:'C'},{id:'sistemas',y:1.45,h:7,w:10.4,el:10,lift:0,hora:.15,n:'B'},
 {id:'backend',y:H+1.35,h:6.4,w:10,el:9,lift:H,hora:.55,n:'1'},{id:'frontend',y:2*H+1.35,h:6.4,w:10,el:9,lift:2*H,hora:1,n:'2'},
 {id:'proyecto',y:3*H+2.2,h:7.6,w:10,el:11,lift:3*H,hora:2,n:'A'},{id:'contacto',y:7.35,h:19.4,w:13,el:12,lift:3*H,hora:2,n:'@'}];
const secs=PAR.map(p=>document.getElementById(p.id)),btn=[...document.querySelectorAll('nav a')],cielos=['#dia','#tarde','#noche'].map($),visor=$('#visor');
const ROT=[[1,'Redes LAN',-2.5,1.45,1.25],[1,'Linux',-1.9,2.3,-1.3],[1,'Montaje de equipos',1.45,1.7,-2.4],
 [2,'MySQL y SQLite',-2.1,H+2.1,.5],[2,'Docker',.2,H+2.1,-2.2],[2,'API REST',1,H+1.12,1.45],
 [3,'UX/UI',-2.4,2*H+1.0,1.8],[3,'Figma',-1.9,2*H+2.3,-2.8],[3,'Diseño responsive',1.3,2*H+1.4,-2.2],
 [4,'Foro',-1.4,3*H+2.35,1.65],[4,'Chatbot de IA',.75,3*H+1.4,2.15],[4,'Analítica emocional',1.5,3*H+1.75,-2.35]]
 .map(([k,t,x,y,z])=>{const e=document.createElement('span');e.textContent=t;$('#rotulos').append(e);return{k,e,v:new T.Vector3(x,y,z)}});

let W,A,chico,s=0,giro=0,giroV=0,px=0,pxV=0,t0=null,llegada=0,ant=-1,saluda=-9,pide=-9,late=-9,ahora=0;
const medir=()=>{W=lienzo.clientWidth;A=lienzo.clientHeight;chico=innerWidth<=900;r.setPixelRatio(Math.min(devicePixelRatio,2));r.setSize(W,A,false);cam.aspect=W/A};
const meta=()=>{ // posición continua entre secciones
  if(window.fijo!=null)return window.fijo;
  const c=scrollY+(chico?innerHeight*.35:innerHeight*.5),m=secs.map(e=>{const b=e.offsetTop;return chico?b+innerHeight*.35:b+e.offsetHeight/2});
  if(c<=m[0])return 0;for(let i=1;i<m.length;i++)if(c<m[i])return i-1+sua(lim(((c-m[i-1])/(m[i]-m[i-1])-.28)/.44));return m.length-1};

const v=new T.Vector3(),Q=new T.Quaternion(),E=new T.Vector3(),O=new T.Object3D(),FRENTE=new T.Vector3(Math.SQRT1_2,0,Math.SQRT1_2),m1=new T.Matrix4(),m2=new T.Matrix4();
const alt=[0,0,0,0]; // desplazamiento vertical de cada planta en la entrada
function pieza(n,{x=0,y=0,z=0,eje=E.set(0,1,0),g=0,sx=1,sy=1,sz=1,padre=null}={}){
  const [a,b,c,k]=pivotes[n],M4=matrices[PARTES.indexOf(n)];
  Q.setFromAxisAngle(eje,g);M4.compose(v.set(a+x,c+y,-b+z),Q,O.scale.set(sx,sy,sz)).multiply(m1.makeTranslation(-a,-c,b));
  if(padre)M4.premultiply(padre);if(k>=0&&k<4&&!padre)M4.elements[13]+=alt[k];return M4}
const Xx=new T.Vector3(1,0,0),Yy=new T.Vector3(0,1,0),Zz=new T.Vector3(0,0,1);

function pinta(ms){
  const q=quieto.matches?3:ms/1000,mv=!quieto.matches;ahora=q;if(t0==null)t0=mv&&meta()<.5?q:q-9;const e=q-t0; // e: segundos desde la entrada
  const m=meta();s=!mv?Math.round(m):window.fijo!=null||Math.abs(m-s)<.0005?m:s+(m-s)*.1;giro+=(giroV-giro)*.12;px+=(pxV-px)*.05;
  const i=Math.min(PAR.length-2,Math.floor(s)),t=s-i,a=PAR[i],b=PAR[i+1],P=k=>mix(a[k],b[k],t),hora=P('hora');

  // Cielo y luz
  const noche=lim(hora-1)*.6+lim(hora)*.4,ocaso=1-Math.abs(hora-1);
  comun.noche.value=noche;comun.ocaso.value=lim(ocaso);comun.seg.value=q;
  const sube=lim(s/4)*(s>4?1-(s-4):1),tr=`translate3d(${(-px*14).toFixed(1)}px,${(sube*(chico?10:15)).toFixed(2)}%,0)`;
  cielos[0].style.transform=cielos[1].style.transform=cielos[2].style.transform=tr;
  cielos[0].style.visibility=hora>=1?'hidden':'visible';cielos[1].style.opacity=lim(hora);cielos[2].style.opacity=lim(hora-1);

  // Cámara
  const util=window.centrado?W*.9:chico?W-56:W*.45,tan=Math.tan(cam.fov*Math.PI/360),ent=1-sua(lim(e/3.4));
  const d=Math.max(P('h')/(2*tan),P('w')*A/util/(2*tan))+3+ent*12;
  const az=Math.PI/4+giro+px*.07-ent*.75+(mv?Math.sin(q*.35)*.025:0),el=P('el')*Math.PI/180;
  cam.position.set(Math.cos(az)*Math.cos(el)*d+.35,P('y')+Math.sin(el)*d,Math.sin(az)*Math.cos(el)*d-.35);cam.lookAt(.35,P('y'),-.35);
  const des=chico?28:-(W*.465+util/2-W/2);if(window.centrado)cam.setViewOffset(W,A,0,-A*.07,W,A);else cam.setViewOffset(W,A,des,0,W,A);cam.updateProjectionMatrix();cam.updateMatrixWorld();

  // Entrada: crece la plaza y caen las plantas una a una
  M.plaza.scale.setScalar(Math.max(.001,rebote(e/.9)));
  for(let k=0;k<4;k++){alt[k]=(1-bote((e-.7-k*.38)/1.05))*(20+k*3);M['p'+k].position.y=alt[k];M['p'+k].visible=e>.7+k*.38}
  M.din.visible=e>.7;const pop=rebote((e-2.9)/.7);

  // Ascensor
  const lift=P('lift');M.cabina.position.y=lift;M.cabina.visible=e>.8;
  const act=Math.round(s);if(act!=ant){ant=act;llegada=q;if(act==4&&mv)estalla(20,q+.35);if(e>1)campana();visor.textContent=PAR[act].n}
  const vel=m-s;visor.textContent=Math.abs(vel)>.04&&mv?(vel>0?'▲':'▼'):PAR[act].n;
  const w=q-llegada;

  // Piezas con vida propia
  const o=mv?1:0,on=Math.sin;
  pieza('arbol1',{eje:Zz,g:o*on(q*1.1)*.035,sx:1,sy:Math.max(.001,rebote((e-.6)/.8))});pieza('arbol2',{eje:Zz,g:o*on(q*1.2+1)*.035,sy:Math.max(.001,rebote((e-.8)/.8))});pieza('arbol3',{eje:Zz,g:o*on(q*1.3+2)*.03});
  pieza('fan',{eje:Zz,g:q*9});
  const cx=-.9+on(q*.55)*.9;pieza('carro',{x:cx});pieza('carga',{x:cx,eje:Zz,g:-Math.cos(q*.55-.5)*.07*o});
  pieza('silla',{g:on(q*.8)*.5*o});
  for(let k=0;k<5;k++)pieza('bar'+k,{sy:act==4&&mv?Math.max(.05,rebote((w-.2-k*.13)/.7)*(1+on(q*1.6+k*1.3)*.07)):1});
  for(const [n,f] of[['boc1',0],['boc2',1.6]]){const c=(q+f)%5,z=mv?(c<4.4?rebote(c/.45):1-sua((c-4.4)/.6)):1;const k=Math.max(.001,z);pieza(n,{sx:k,sy:k,sz:k,y:o*on(q*2+f)*.03})}
  const br=o*Math.abs(on(q*2.4))*.05,hola=q-saluda<2.6?1:.0,sal=hola?lim((q-saluda)*4)*lim((2.6-q+saluda)*4):act==4?lim((w-.6)*3)*lim((3.4-w)*3):0;
  m2.copy(pieza('robot',{y:br+o*sal*Math.abs(on(q*7))*.12,eje:FRENTE,g:o*on(q*1.2)*.05}));const mr=m2.clone();mr.elements[13]-=alt[3];
  const bz=pieza('brazoR',{eje:FRENTE,g:sal*(2.3+on(q*11)*.35),padre:mr});bz.elements[13]+=alt[3];
  const sm=lim((w-.15)*4)*lim((2.4-w)*4);pieza('mano',{y:lift,eje:FRENTE,g:o*sm*(2.1+on(q*12)*.35)});if(e<.8)matrices[PARTES.indexOf('mano')].makeScale(0,0,0);
  M.veleta.rotation.y=.5+o*(on(q*.5)*.5+on(q*1.7)*.12);M.veleta.position.y=VY+alt[3];M.veleta.visible=M.p3.visible;
  const lt=Math.max(0,on(q*3.2))**6*.07*o+Math.max(0,1-(q-late)*2.2)*(q>=late?.35:0),kc=Math.max(.001,pop*(1+lt));
  M.corazon.scale.setScalar(kc);M.corazon.rotation.y=o*on(q*.6)*.35;M.corazon.material.uniforms.brillo.value=noche*(.45+lt*4);M.corazon.position.y=CY+alt[3];

  // Datos por los cables; al tocar el mostrador, más rápido
  let n=0;const prisa=q-pide<2.5?4:1;for(const c of VIAS)for(let j=0;j<c.n;j++){c.f=(c.f??0);const u=(c.f+j/c.n)%1;c.l.getPointAt(u,O.position);O.position.y+=alt[c.k];O.rotation.set(0,0,0);
    O.scale.setScalar(e>3?(c.g||1)*(.75+Math.sin(u*Math.PI)*.5):.001);O.updateMatrix();paq.setMatrixAt(n++,O.matrix)}
  const dt=Math.min(.05,Math.max(0,q-(pinta.q??q)));pinta.q=q;for(const c of VIAS)c.f=(c.f+dt*c.v*(c.k?prisa:1))%1;paq.instanceMatrix.needsUpdate=true;

  // Palomas
  const dia=lim(1.6-hora)*lim(e-2.5);for(const p of aves){const g=p.g,f=q*p.v+p.f;g.visible=dia>.01;g.position.set(-1.5+Math.cos(f)*p.R,p.y+on(f*2.3)*.35,-1.5+on(f)*p.R);g.rotation.set(0,-f,on(f*2)*.15-.2);g.scale.setScalar(dia*.95);
    const l=on(q*11+p.f*5)*(on(q*.9+p.f)>-.2?.75:.12)+.15;p.a.rotation.z=l;p.b.rotation.z=-l}
  // Luces de noche
  const nn=lim((noche-.35)/.5);hBomb.material.opacity=nn*(.8+on(q*2)*.12);hFar.material.opacity=nn*.85;hCor.material.opacity=nn*(.32+lt*3);hLuc.material.opacity=nn;
  for(const h of[hBomb,hFar,hCor,hLuc])h.visible=nn>.01;
  if(nn>.01){const p=hLuc.geometry.attributes.position;luc.forEach((l,k)=>p.setXYZ(k,l.x+on(q*.5+l.f)*.6,l.y+on(q*.8+l.f*2)*.45,l.z+Math.cos(q*.4+l.f)*.6));p.needsUpdate=true}
  // Corazones: suben solos en la azotea y estallan al tocar
  if(mv&&act>=4&&w>1&&q-(pinta.c??0)>.7){pinta.c=q;const c=cors[sigC++%NC],r2=Math.random;Object.assign(c,{t0:q,x:.45,y:CY+.4,z:-.25,vx:(r2()-.5)*.8,vy:2.1,vz:(r2()-.5)*.8,s:.14+r2()*.12})}
  cors.forEach((c,k)=>{const u=q-c.t0;if(u<0||u>2.6){O.scale.setScalar(0);O.position.set(0,-50,0)}else{O.position.set(c.x+c.vx*u,c.y+c.vy*u-.42*u*u,c.z+c.vz*u);O.quaternion.copy(cam.quaternion);O.rotateZ(on(u*4+k)*.35);O.scale.setScalar(c.s*lim(u*6)*lim((2.6-u)*2)*1.5)}O.updateMatrix();mini.setMatrixAt(k,O.matrix)});mini.instanceMatrix.needsUpdate=true;

  r.render(escena,cam);
  btn.forEach((x,k)=>k==act?x.setAttribute('aria-current','true'):x.removeAttribute('aria-current'));
  for(const x of ROT){const ok=x.k==act&&Math.abs(s-act)<.12;x.e.style.opacity=ok?1:0;if(Math.abs(s-x.k)>.6)continue;
    const [X,Y]=proy(x.v),l=x.e.offsetWidth/2;x.e.style.transform=`translate(${Math.round(lim(X,l+6,W-l-(chico?54:80))-l)}px,${Math.round(Y-42)}px)`}
  if(gl.v){const [X,Y]=proy(gl.v);globo.style.transform=`translate(${Math.round(lim(X-globo.offsetWidth/2,8,W-globo.offsetWidth-(chico?56:90)))}px,${Math.round(Math.max(60,Y-globo.offsetHeight-14))}px)`}
}
const proy=p=>{v.copy(p).project(cam);return[(v.x+1)/2*W,(1-v.y)/2*A]};

// ---- Tocar la maqueta: robot, corazón y mostrador
const globo=$('#globo'),gl={v:null};let cierra;
const di=(p,t)=>{gl.v=p;globo.textContent=t;globo.classList.add('on');clearTimeout(cierra);cierra=setTimeout(()=>globo.classList.remove('on'),2800)};
const frases=['¡Hola! Soy Hearty, el chatbot de Heart to Heart.','Me programaron con Python y Flask.','Hablo con la web por una API REST.'];let fr=0;
const TOCA=[{p:new T.Vector3(.75,3*H+1.0,2.15),R:.95,f(){saluda=ahora;di(this.a,frases[fr++%3])},a:new T.Vector3(.75,3*H+1.6,2.15)},
 {p:new T.Vector3(.45,CY,-.25),R:.95,f(){late=ahora;if(!quieto.matches)estalla(26,ahora);nota(330,.5);nota(494,.6,.12)}},
 {p:new T.Vector3(1,H+.7,1.5),R:1.15,f(){pide=ahora;di(this.a,'GET /marcos → 200 OK');nota(1320,.5)},a:new T.Vector3(1,H+1.4,1.45)}];
const toca=(x,y)=>TOCA.find(o=>{const [a,b]=proy(o.p),k=A/2/(Math.tan(cam.fov*Math.PI/360)*cam.position.distanceTo(o.p));return Math.hypot(x-a,y-b)<Math.max(22,o.R*k)});

// ---- Arrastrar para girar
let ini=null,movido=0;const fuera=e=>e.target.closest('.txt,nav,button');
document.addEventListener('pointerdown',e=>{if(e.button||fuera(e)||(chico&&e.clientY>A))return;ini=[e.clientX,giroV];movido=0;lienzo.classList.add('girando')});
addEventListener('pointermove',e=>{pxV=quieto.matches||e.pointerType=='touch'?0:e.clientX/innerWidth*2-1;
  if(ini){const d=e.clientX-ini[0];movido=Math.max(movido,Math.abs(d));giroV=lim(ini[1]-d/W*2.2,-.55,.55)}
  else if(e.pointerType!='touch')document.body.style.cursor=!fuera(e)&&toca(e.clientX,e.clientY)?'pointer':''});
addEventListener('pointerup',e=>{if(ini&&movido<6)toca(e.clientX,e.clientY)?.f();ini=null;lienzo.classList.remove('girando')});
addEventListener('pointercancel',()=>{ini=null;lienzo.classList.remove('girando')});

// ---- Sonido, apagado hasta que se active
let au=null;const bs=$('#sonido');
function nota(f,dur,ret=0){if(!au)return;const o=au.createOscillator(),g=au.createGain(),t=au.currentTime+ret;o.frequency.value=f;o.type='sine';g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(.16,t+.01);g.gain.exponentialRampToValueAtTime(.0008,t+dur);o.connect(g).connect(au.destination);o.start(t);o.stop(t+dur)}
function campana(){nota(988,1.1);nota(1976,.5);nota(784,1.3,.22)}
bs.addEventListener('click',()=>{if(au){au.close();au=null}else{au=new AudioContext();campana()}bs.setAttribute('aria-pressed',!!au);bs.textContent=au?'Quitar sonido':'Activar sonido'});

new ResizeObserver(medir).observe(lienzo);medir();s=meta();
carga.hidden=true;window.pinta=pinta;
r.setAnimationLoop(t=>{if(window.fijo==null)pinta(t)});
}catch(e){fallo(e)}
