import * as T from './lib/three.module.min.js'
const $=s=>document.getElementById(s),{sin,cos,atan2,PI,hypot,abs,min,max,floor}=Math,clamp=(x,l,h)=>min(h,max(l,x)),mix=(a,b,t)=>a+(b-a)*t,V=T.Vector3
let seed=23572
const R=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296),pick=a=>a[floor(R()*a.length)],mobile=matchMedia('(pointer:coarse)').matches
const [dem,{lots,ponds},major,lanes]=await Promise.all(['ground','village','osm','lanes'].map(f=>fetch(f+'.json?v=xf7').then(r=>r.json())))
const worksArea=(x,z)=>x>-253&&x< -128&&z>-407&&z< -250
const entranceArea=(x,z)=>x>=-471&&x<=-347&&z>=-379&&z<=-278
const roads=[...major,...lanes],scene=new T.Scene(),cam=new T.PerspectiveCamera(51,1,.17,6000),render=new T.WebGLRenderer({canvas:$('view'),antialias:true,powerPreference:'high-performance'})
render.shadowMap.enabled=true;render.shadowMap.type=T.PCFSoftShadowMap;render.shadowMap.autoUpdate=false
render.toneMapping=T.ACESFilmicToneMapping;render.toneMappingExposure=1.04
scene.fog=new T.FogExp2(0xd2e4e5,.0014)
const sun=new T.DirectionalLight(0xffe6bc,2.9),hemi=new T.HemisphereLight(0xe0f0ff,0xab947a,1.6)
scene.add(sun,sun.target,hemi);sun.castShadow=true;sun.shadow.mapSize.setScalar(mobile?1536:2048);sun.shadow.bias=-.00022;sun.shadow.normalBias=.06
const sky=new T.Mesh(new T.SphereGeometry(4700,36,20),new T.ShaderMaterial({side:T.BackSide,depthWrite:false,uniforms:{top:{value:new T.Color()},horizon:{value:new T.Color()},dir:{value:new V()},time:{value:0},cloud:{value:1}},vertexShader:'varying vec3 ray;void main(){ray=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:`
varying vec3 ray;uniform vec3 top,horizon,dir;uniform float time,cloud;
float hash(vec2 p){vec3 p3=fract(vec3(p.xyx)*.1031);p3+=dot(p3,p3.yzx+33.33);return fract((p3.x+p3.y)*p3.z);}
float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
void main(){vec3 r=normalize(ray);vec3 c=mix(horizon,top,pow(max(r.y,0.),.52));vec2 uv=r.xz*2./max(.03,r.y)+time*.005;float f=0.,a=.54;for(int i=0;i<5;i++){f+=noise(uv)*a;uv=mat2(1.7,-1.2,1.2,1.7)*uv;a*=.5;}
c=mix(c,vec3(1.,.98,.95),cloud*smoothstep(.46,.76,f)*smoothstep(.01,.22,r.y));float s=max(dot(dir,r),0.);c+=vec3(1.,.8,.58)*(.45*pow(s,12.)+1.8*pow(s,420.)+3.*pow(s,4200.))*cloud;gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`}))
scene.add(sky)
const U=sky.material.uniforms,loader=new T.TextureLoader(),textures={}
function tex(id){if(textures[id])return textures[id];const t=loader.load('maps/'+id+'.jpg',texture=>{texture.dispose();texture.needsUpdate=true});if(!t.image){
 const c=document.createElement('canvas');c.width=c.height=4
 const k=c.getContext('2d')
 k.fillStyle=id.endsWith('_n')?'#8080ff':({grass_ground:'#6c603d',asphalt_02:'#5a5954',clay_roof_tiles_02:'#98552d',concrete_floor_01:'#7a7160',white_plaster_02:'#999388',roof_tiles:'#ad8b71',brick_wall_001:'#684c42',dirt:'#65543d'}[id]||'#888888')
 k.fillRect(0,0,4,4);t.image=c;t.needsUpdate=true
 }
 t.wrapS=t.wrapT=T.RepeatWrapping;t.anisotropy=4;if(!id.endsWith('_n'))t.colorSpace=T.SRGBColorSpace;return textures[id]=t}
function surface(id,scale=.4,opts={}){return new T.MeshStandardMaterial({side:T.DoubleSide,vertexColors:true,roughness:.86,...(id?{map:tex(id),normalMap:tex(id+'_n'),normalScale:new T.Vector2(scale,scale)}:{}),...opts})}
const plain=surface(),stone=surface('concrete_floor_01'),brick=surface('brick_wall_001'),slate=surface('roof_tiles',.91),rust=surface('clay_roof_tiles_02',.92),white=surface('white_plaster_02'),glass=surface(null,0,{roughness:.18,metalness:.16}),warm=surface(null,0,{emissive:0xffb359,emissiveIntensity:.05}),earth=surface('dirt')
function finish(m,code){m.onBeforeCompile=s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+code)};m.customProgramCacheKey=()=>code}
finish(white,'diffuseColor.rgb=clamp(diffuseColor.rgb*vec3(.52,.53,.56)+vec3(.65,.64,.61),0.,1.);vec2 grid=abs(fract(vMapUv*vec2(9.,16.))-.5);diffuseColor.rgb*=1.-.11*smoothstep(.47,.5,max(grid.x,grid.y))*(1.-smoothstep(.02,.1,fwidth(vMapUv.x)));')
finish(stone,'diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.23,.57,.2))*.66+.26)*vec3(1.,.999,.968);')
finish(slate,'diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.21,.7,.09)))*vec3(.58,.75,.85);')
const batches=new Map()
function face(mat,points,tint,w=1,h=1){
 if(!batches.has(mat))batches.set(mat,{p:[],c:[],uv:[],idx:[]})
 let {p,c,uv,idx}=batches.get(mat),n=p.length/3,col=new T.Color(tint)
 points.forEach((pt,i)=>{p.push(...pt);c.push(col.r,col.g,col.b);uv.push(i==1||i==2?w:0,i>=2?h:0)})
 idx.push(n,n+1,n+2);if(points.length==4)idx.push(n,n+2,n+3)
}
function bake(){
 for(let [mat,b] of batches){
 let g=new T.BufferGeometry();for(let [a,x,k] of [['position',b.p,3],['color',b.c,3],['uv',b.uv,2]])g.setAttribute(a,new T.Float32BufferAttribute(x,k))
 g.setIndex(b.idx);g.computeVertexNormals();let m=new T.Mesh(g,mat);m.receiveShadow=true;m.castShadow=[white,brick,slate,rust].includes(mat)||mat.userData.facade===true;scene.add(m)
 }batches.clear()
}
function canvasTex(w,h,paint){let c=document.createElement('canvas');c.width=w;c.height=h;paint(c.getContext('2d'));let t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t}
function inPoly(x,z,p){let ok=false;for(let i=0,j=p.length-1;i<p.length;j=i++){let [a,b]=p[i],[c,d]=p[j];if((b>z)!=(d>z)&&x<(c-a)*(z-b)/(d-b)+a)ok=!ok}return ok}
const pondsBox=ponds.map(p=>[min(...p.map(q=>q[0])),min(...p.map(q=>q[1])),max(...p.map(q=>q[0])),max(...p.map(q=>q[1]))])
const waterAt=(x,z)=>pondsBox.findIndex(([a,b,c,d],i)=>x>=a&&x<=c&&z>=b&&z<=d&&inPoly(x,z,ponds[i]))
const segs=[]
for(let [w,p] of roads)for(let i=1;i<p.length;i++){let [x,z]=p[i-1],u=p[i][0]-x,v=p[i][1]-z;segs.push([x,z,u,v,u*u+v*v,w])}
function nearest(x,z,lim=0){
 let best=1e9,out;for(let [a,b,u,v,l,w]of segs){if(w<lim)continue;let t=clamp(((x-a)*u+(z-b)*v)/l,0,1),X=a+u*t,Z=b+v*t,d=(X-x)**2+(Z-z)**2
 if(d<best){best=d;out={x:X,z:Z,u,v,w}}}out.d=Math.sqrt(best);return out
}
function sample(data,n,x,z){x=clamp(x,0,n-1.001);z=clamp(z,0,n-1.001);let a=floor(x),b=floor(z),i=b*n+a;return mix(mix(data[i],data[i+1],x-a),mix(data[i+n],data[i+n+1],x-a),z-b)}
function base(x,z){return sample(dem,377,188+x/25,188+z/25)*.1}
const start=-1800,step=4,N=801,ht=new Float32Array(N*N)
for(let j=0;j<N;j++)for(let i=0;i<N;i++)ht[j*N+i]=base(start+i*step,start+j*step)
function level(x,z,w,d,h,edge=12){for(let j=max(0,floor((z-d-edge-start)/step));j<min(N,(z+d+edge-start)/step+1);j++)for(let i=max(0,floor((x-w-edge-start)/step));i<min(N,(x+w+edge-start)/step+1);i++){let t=clamp(max(abs(start+i*step-x)-w,abs(start+j*step-z)-d)/edge,0,1);ht[j*N+i]=mix(h,ht[j*N+i],t*t*(3-2*t))}}
const H=(x,z)=>x<start||z<start||x>1400||z>1400?base(x,z):sample(ht,N,(x-start)/step,(z-start)/step)
const lakes=ponds.map((p,i)=>{let [x,z,X,Z]=pondsBox[i],y=i<3?1.18:base((x+X)/2,(z+Z)/2)
 for(let u=x-6;u<=X+6;u+=4)for(let v=z-6;v<=Z+6;v+=4)if(inPoly(u,v,p))level(u,v,3,3,y-.16,7)
 return y})
for(let [x,z,w,d] of lots)level(x,z,min(w,16)*.53,min(d,16)*.56,H(x,z),9)
for(let [x,z,w,d]of [[163,-579,89,39],[-411,-514,47,40],[-451,-269,26,45],[-209,-1100,19,13]])level(x,z,w,d,base(x,z),35)
const gateY=base(-451,-269)
level(-410,-326,66,45,gateY,41)
level(-192,-327,68,76,20,34)
level(-182,-240,23,14,19.65,22)
// Local road-aligned frame for the two adjoining courtyards.
const bendAngle=.50, bendHeight=19.65
function yardXY(u,v){return [-191.7+u*cos(bendAngle)-v*sin(bendAngle),-248.8+u*sin(bendAngle)+v*cos(bendAngle)]}
function yardUV(x,z){return [(x+191.7)*cos(bendAngle)+(z+248.8)*sin(bendAngle),(z+248.8)*cos(bendAngle)-(x+191.7)*sin(bendAngle)]}
function gardenArea(x,z){
 const [u,v]=yardUV(x,z);return u>-24&&u<36&&v>-10&&v<23
}
const barriers=[]
function fenceCollision(x,z,r){
 if(!gardenArea(x,z))return false
 const [u,v]=yardUV(x,z)
 return barriers.some(([a,b,c,d])=>abs(a-u)<c+r&&abs(b-v)<d+r)
}
function paveBend(){
 for(let j=0;j<N;j++)for(let i=0;i<N;i++){
 const x=start+i*step,z=start+j*step
 if(abs(x+180)>70||abs(z+240)>65)continue
 const [u,v]=yardUV(x,z),k=clamp(max(-24-u,u-37,-10-v,v-22)/17,0,1)
 ht[j*N+i]=mix(bendHeight,ht[j*N+i],k*k*(3-2*k))
 }}
paveBend()

function land(){
 const colors=['#71943d','#8eaa56','#cbb532','#8ea755','#698e47','#739659','#869f4e','#a1b55a','#8b9e62','#839862','#998450','#7c9654']
 const quilt=canvasTex(3072,3072,c=>{
 c.fillStyle='#516b39';c.fillRect(0,0,3072,3072);c.translate(1728,1728);c.scale(.96,.96)
 for(let i=-15;i<12;i++)for(let j=-15;j<12;j++){
 let x=i*125,z=j*125;c.save();c.translate(x,z);c.rotate(.22+.49*sin(x/201)*cos(z/173));let ww=14+17*R()
 for(let a=-86;a<80;a+=ww)for(let b=-80;b<80;){let h=21+R()*54;c.fillStyle=pick(colors);c.fillRect(a,b,ww-1.2,h-1.2);c.strokeStyle='#3b53268a';c.lineWidth=.8;c.strokeRect(a,b,ww,h);c.fillStyle='#415b3427';for(let q=1;q<ww;q+=2.6)c.fillRect(a+q,b,1,h);b+=h}c.restore()}
 for(let [x,z,w,d,a]of lots){c.save();c.translate(x,z);c.rotate(a);c.fillStyle='#998c65';c.fillRect(-w*.64,-d*.66,w*1.28,d*1.77);c.restore()}
 for(let [w,p] of roads){c.strokeStyle='#ad9f79';c.lineWidth=w+2;c.lineJoin='round';c.beginPath();p.forEach(([a,b])=>c.lineTo(a,b));c.stroke()}
 for(let i=0;i<155000;i++){c.fillStyle=R()<.5?'#e4e08831':'#273d292b';c.fillRect(R()*3200-1800,R()*3200-1800,1+R()*3,1+R()*3)}
 })
 const m=surface('grass_ground',.5,{vertexColors:false});m.onBeforeCompile=s=>{s.uniforms.quilt={value:quilt};s.fragmentShader='uniform sampler2D quilt;\n'+s.fragmentShader.replace('#include <map_fragment>','vec3 grass=texture2D(map,vMapUv*600.).rgb;diffuseColor.rgb=texture2D(quilt,vMapUv).rgb*(.25+grass.g*2.25);')}
 function ground(n,size,a,mat,fn){let g=new T.PlaneGeometry(size,size,n-1,n-1);g.rotateX(-PI/2);g.translate(a+size/2,0,a+size/2);let p=g.attributes.position;for(let i=0;i<p.count;i++)p.setY(i,fn(p.getX(i),p.getZ(i)));g.computeVertexNormals();let o=new T.Mesh(g,mat);o.receiveShadow=true;scene.add(o)}
 ground(175,9400,-4700,new T.MeshLambertMaterial({color:0x516b44}),(x,z)=>base(x,z)-clamp((min(x+1800,z+1800,1400-x,1400-z))/3,0,14)-.15)
 for(let j=0;j<10;j++)for(let i=0;i<10;i++){
 let X=start+i*320,Z=start+j*320,n=(X>=-840&&X<440&&Z>=-840&&Z<440)?80:32
 let g=new T.PlaneGeometry(320,320,n,n);g.rotateX(-PI/2);g.translate(X+160,0,Z+160)
 let p=g.attributes.position;for(let k=0;k<p.count;k++){let u=p.getX(k),v=p.getZ(k);p.setY(k,H(u,v));g.attributes.uv.setXY(k,(u-start)/3200,1-(v-start)/3200)}
 g.computeVertexNormals();let o=new T.Mesh(g,m);o.receiveShadow=true;scene.add(o)
 }
}
land()
const ripple={value:0}
const water=new T.ShaderMaterial({uniforms:{time:ripple,tone:{value:new T.Color(0x76b2ac)},mist:{value:scene.fog.color},density:{value:.0014}},vertexShader:`varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,fragmentShader:`
uniform vec3 tone,mist;uniform float time,density;varying vec3 pos;void main(){
 vec2 p=pos.xz;vec3 v=cameraPosition-pos;float d=length(v);v=normalize(v);
 float t=time*.95;float wave=sin(p.x*3.+p.y*5.+t+sin(p.y*2.+t))+sin(p.y*8.+p.x*1.8-t*1.35+sin(p.x*4.+t))+sin(p.y*2.5+p.x*2.+t);
 float f=clamp(.15+pow(1.-abs(v.y),3.)*.8+wave*.044,0.,1.);
 vec3 c=mix(tone*vec3(.21,.38,.31),tone*1.8,f)+tone*.025*sin(p.x*.2+p.y*.5);
 c+=tone*smoothstep(2.45,3.,wave)*.86;gl_FragColor=vec4(mix(c,mist,1.-exp(-d*d*density*density)),1.);
 #include <colorspace_fragment>
}`,side:T.DoubleSide})
ponds.forEach((p,i)=>{let g=new T.ShapeGeometry(new T.Shape(p.map(([x,z])=>new T.Vector2(x,-z))));g.rotateX(-PI/2);g.translate(0,lakes[i],0);scene.add(new T.Mesh(g,water))})
const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(.7,1,1,7),ball=new T.SphereGeometry(1,9,7),instances=new Map(),dummy=new T.Object3D()
const trim=new T.MeshStandardMaterial({roughness:.73}),leaves=new T.MeshLambertMaterial(),lights=new T.MeshStandardMaterial({emissive:0xffa13c}),metal=new T.MeshStandardMaterial({roughness:.3,metalness:.42})
function inst(geo,m,x,y,z,w,h,d,a,col,pitch=0,roll=0){
 dummy.position.set(x,y,z);dummy.scale.set(w,h,d);dummy.rotation.set(pitch,-a,roll,'YXZ');dummy.updateMatrix()
 if(!instances.has(geo))instances.set(geo,new Map());let v=instances.get(geo)
 if(!v.has(m))v.set(m,[]);v.get(m).push([dummy.matrix.clone(),col])
}
function flush(){
 for(let [g,v]of instances)for(let [m,data] of v){
 let obj=new T.InstancedMesh(g,m,data.length);data.forEach(([M,c],i)=>{obj.setMatrixAt(i,M);obj.setColorAt(i,new T.Color(c))});obj.castShadow=true;obj.receiveShadow=true;scene.add(obj)
 }instances.clear()
}
const world=(x,y,z,w,h,d,c,a=0,m=trim)=>inst(cube,m,x,y,z,w,h,d,a,c)
function ribbon(path,w,offset,mat,col,lift=.096){
 let prev
 for(let i=1;i<path.length;i++){
 let [x,z]=path[i-1],[X,Z]=path[i],d=hypot(X-x,Z-z),n=Math.ceil(d/1.9),u=(Z-z)/d,v=(x-X)/d
 for(let j=0;j<=n;j++){
 let pos=b=>{let a=mix(x,X,j/n)+u*b,c=mix(z,Z,j/n)+v*b;return [a,H(a,c)+lift,c]},q=[pos(offset-w/2),pos(offset+w/2)]
 if(prev)face(mat,[prev[0],prev[1],q[1],q[0]],col,w/4,.5);prev=q
 }}}
// Continuous slab coordinates, broom finish and recessed expansion joints.
const paving=surface('concrete_floor_01',.61,{roughness:.87})
finish(paving,`
vec2 p=vMapUv;
float gr=dot(diffuseColor.rgb,vec3(.24,.57,.19));
float edge=min(p.x,1.-p.x);
float seam=abs(fract(p.y+.5)-.5);
float contrast=1.-smoothstep(.02,.13,fwidth(p.y));
float saw=1.-smoothstep(.001,.003+fwidth(p.y),seam);
float sand=fract(sin(dot(floor(p*vec2(680.,960.)),vec2(13.3,34.1)))*21583.9);
float grain=(sand-.5)*.037+(sin(p.y*1590.+sin(p.x*70.)*.5))*.011;
float wear=(1.-smoothstep(.0,.11,edge))*(.084+gr*.18);
float variation=fract(sin(floor(p.y)*1.34)*2333.21)*.026;
diffuseColor.rgb=vec3(.285+gr*.93+variation-wear+grain*contrast-.123*saw*contrast)*vec3(1.02,1.,.94);
`)
function paveRoad(p,w,lift){
 let pair,dist=0
 for(let i=1;i<p.length;i++){
  const [a,b]=p[i-1],[c,d]=p[i],L=hypot(c-a,d-b)
  if(L<.001)continue
  const n=Math.ceil(L/1.3),u=(d-b)/L,v=(a-c)/L
  for(let j=0;j<=n;j++){
   if(i>1&&!j)continue
   let x=mix(a,c,j/n),z=mix(b,d,j/n),dx=u,dz=v
   if(j===n&&i+1<p.length){
    const [e,f]=p[i+1],r=hypot(e-c,f-d)||1
    let U=(f-d)/r,V=(c-e)/r,k=max(.62,1+u*U+v*V)
    dx=(u+U)/k;dz=(v+V)/k
   }
   const side=t=>[x+dx*t,H(x+dx*t,z+dz*t)+lift,z+dz*t],next=[side(-w/2),side(w/2)]
   if(pair){
    face(paving,[pair[0],pair[1],next[1],next[0]],0xf4eee4)
    let arr=batches.get(paving).uv,A=dist/4.15
    dist+=L/n
    arr.splice(arr.length-8,8,0,A,1,A,1,dist/4.15,0,dist/4.15)
   }
   pair=next
  }
 }
}

for(let [w,p]of roads){
 ribbon(p,w+.31,0,earth,0xddd3ac,.045);paveRoad(p,w,w>7?.171:w>5?.132:w<3?.097:.108)
 if(w>5)for(let t of [-.46,.46,0])ribbon(p,.14,w*t,plain,t===0?0xfcc05f:0xfaf7db,w>7?.205:.164)
}
bake()
const blocks=[]
const shadow=surface(null,0,{map:canvasTex(128,128,c=>{let g=c.createRadialGradient(64,64,3,64,64,64);g.addColorStop(0,'#190f06c5');g.addColorStop(.7,'#251d1450');g.addColorStop(1,'#21170700');c.fillStyle=g;c.fillRect(0,0,128,128)}),transparent:true,depthWrite:false})
function shade(x,z,w,d,a=0){face(shadow,[[-w,d],[w,d],[w,-d],[-w,-d]].map(([u,v])=>{let X=x+u*cos(a)-v*sin(a),Z=z+v*cos(a)+u*sin(a);return [X,H(X,Z)+.07,Z]}),0xffffff)}
const windowMat=surface(null,0,{map:canvasTex(256,256,c=>{
 c.fillStyle='#564b40';c.fillRect(0,0,256,256);let g=c.createLinearGradient(0,0,30,256)
 for(let [i,col]of [[0,'#9ebbc9'],[.32,'#54707c'],[.7,'#24343a'],[1,'#45504b']])g.addColorStop(i,col)
 for(let x of [5,89,173]){c.fillStyle=g;c.fillRect(x,5,78,246);c.fillStyle='#dadecf';c.fillRect(x,58,79,4);c.fillRect(x,5,3,246)}
 c.fillStyle='#fdf8d632';c.beginPath();c.moveTo(10,66);c.lineTo(45,66);c.lineTo(23,164);c.lineTo(39,246);c.lineTo(10,246);c.fill()
 }),roughness:.24})
function sign(text,bg='#922e21',fg='#ffdfa0'){
 return surface(null,0,{map:canvasTex(768,128,c=>{c.fillStyle=bg;c.fillRect(0,0,768,128);c.fillStyle=fg;c.textAlign='center';c.font='bold 80px Microsoft YaHei, sans-serif';c.fillText(text,384,95,730)})})
}
const plaque=sign('家 和 万 事 兴')
function frame(x,z,a,y=H(x,z)){
 let c=cos(a),s=sin(a)
 const P=(u,h,v)=>[x+u*c-v*s,y+h,z+v*c+u*s],B=(u,h,v,w,b,d,col,m=trim)=>inst(cube,m,...P(u,h,v),w,b,d,a,col)
 function panel(m,u,h,v,w,b,col=0xffffff,k=1){face(m,[P(u-w/2,h,v),P(u+w/2,h,v),P(u+w/2,h+b,v),P(u-w/2,h+b,v)],col,k,1)}
 return {P,B,panel}
}
// Use per-building roof finishes where known. Keep the procedural fallback elsewhere.
const ceramic=surface('roof_tiles',.87)
finish(ceramic,'vec3 tile=texture2D(map,vMapUv).rgb;float tone=dot(tile,vec3(.22,.69,.09));diffuseColor.rgb=vColor.rgb*clamp(.38+1.9*tone,.38,1.52);')
const stonePattern=canvasTex(768,768,c=>{
 let prng=21,rand=()=>((prng=prng*16807%2147483647)/2147483647)
 c.fillStyle='#ede8dd';c.fillRect(0,0,768,768)
 for(let j=0;j<60;j++){
  let off=rand()*1100-220
  for(let k=0;k<7;k++){
   let a=rand()*13,phase=rand()*5
   c.beginPath();for(let i=-10;i<785;i+=4)c.lineTo(i,off-.38*i+22*sin(i*.016+off)+a*sin(i*.056+phase)+3*sin(i*.17)+rand()*3)
   c.lineWidth=k===1?rand()*2+.4:rand()*7+.8;c.strokeStyle=k===1?'#7665513a':'#80786a0b';c.stroke()
  }
 }
 for(let j=0;j<22000;j++){c.fillStyle=rand()<.5?'#8266440f':'#ffffff44';c.fillRect(rand()*768,rand()*768,rand()*3,rand()*3)}
})
stonePattern.wrapS=stonePattern.wrapT=T.RepeatWrapping
const marble=new T.MeshStandardMaterial({map:stonePattern,roughness:.28,metalness:.06})
const marbleFace=surface(null,0,{map:stonePattern,roughness:.34})
const colShaft=new T.CylinderGeometry(.94,1,1,32),colRing=new T.CylinderGeometry(1,1,1,32)
function marblePorch(P,B,b,q,h,unit,band){
 const ivory=0xfff9f3,gold=0xb79a68,dark=0x39454e
 // A recessed threshold, two round stone piers and the terrace above.
 const rail=(u,v,w,y,turn=false)=>{
  const bar=(du,H,W,D,hue,ht)=>B(u+(turn?0:du),H,v+(turn?du:0),turn?D:W,ht,turn?W:D,hue,metal)
  bar(0,y+1.04,w,.096,dark,.085);bar(0,y+.86,w,.046,gold,.041);bar(0,y+.12,w,.057,dark,.056)
  const n=Math.ceil(w/.165);for(let j=0;j<=n;j++)bar((j/n-.5)*w,y+.565,j%6===0?.047:.026,.038,dark,.94)
 }
 for(let j=0;j<3;j++){
  let y=.32+unit*j,D=j===0?2.42:2.05
  B(0,y-.14,q+D/2,b*2-.36,.252,D,ivory,marble)
  B(0,y-.186,q+D,2*b-.28,.066,.105,dark)
  B(0,y-.085,q+D,2*b-.28,.066,.11,ivory,marble)
  const reach=j===0?4.24:3.89
  B(0,y-.145,q+(D+reach)/2,5.58,.27,reach-D+.03,ivory,marble)
  B(0,y-.186,q+reach,5.67,.07,.11,dark)
  for(let k of [-1,1]){
   const width=b-3.06
   rail(k*(2.80+width/2),q+D-.035,width,y)
   rail(k*(b-.25),q+D/2,D,y,true)
   rail(k*2.75,q+(D+reach)/2,reach-D,y,true)
   for(let u of [2.76,b-.26])B(k*u,y+.555,q+D,.204,1.11,.206,ivory,marble)
   B(k*2.75,y+.535,q+reach-.05,.215,1.11,.22,ivory,marble)
   if(j>0)B(k*(b-.39),y+unit*.48,q+1.86,.28,unit,.3,ivory,marble)
  }
  if(j>0)rail(0,q+reach-.045,5.42,y)
 }
 for(let s of [-1,1]){
  let u=s*2.22,v=q+3.45
  B(u,.53,v,.73,.48,.73,ivory,marble)
  inst(colShaft,marble,...P(u,2.04,v),.275,2.53,.275,0,ivory)
  for(let [Y,r,H] of [[.79,.368,.11],[.9,.31,.09],[3.18,.308,.136],[3.28,.365,.12]]){
   inst(colRing,marble,...P(u,Y,v),r,H,r,0,ivory)
   inst(colRing,metal,...P(u,Y+.05,v),r+.004,.023,r+.004,0,gold)
  }
  B(u,3.38,v,.8,.14,.8,ivory,marble)
  barriers.push([u,v,.37,.37])
 }
 for(let i=0;i<2;i++)B(0,.145+i*.072,q+4.75-i*.31,4.98,.10+i*.073,.34,ivory,marble)
 B(0,h-.14,q+1.1,wider(b),.23,2.38,band)
 B(0,h-.08,q+3.02,5.94,.24,2.18,ivory,marble)
 B(0,h+.015,q+3.03,6.03,.09,2.23,0x3d6083)
 function wider(b){return b*2+.18}
}

marbleFace.userData.facade=true
function house([x,z,w,d,a,t,src,style],school=false){
 const {P,B,panel}=frame(x,z,a),old=t===1,shed=t===4&&!school,n=shed?1:t,unit=shed?5.5:old?3.1:3.38,h=unit*n+.28,b=w/2,q=d/2,close=hypot(x,z)<420||school||hypot(x+451,z+270)<170
 let color=old?pick([0xb99376,0xd6b398,0xbab4a4]):pick([0xfff9eb,0xfff8e9,0xffead2,0xf3ede0,0xe9ebeb,0xfaf4d7]),band=old?0x574739:pick([0x86796b,0x643e32,0x67645c,0xb79a72,0x5d6668]),roof=school||(!old&&R()<.42)?rust:slate,roofcol=shed?0x5584ac:roof===rust?pick([0xef997e,0xe7896d,0xb97357]):pick([0x778998,0x5d6670,0x6e746f,0x738595])
 if(style?.roof){roof=ceramic;roofcol=style.roof;color=style.wall||0xfbf8ee;band=style.band||0x706863}
 blocks.push([x,z,b,q,a]);shade(x,z,b*1.7,q*1.8,a)
 B(0,-.65,0,w+.19,2.04,d+.19,0x857e73)
 for(let [u,v,U,V]of [[-b,q,b,q],[b,q,b,-q],[b,-q,-b,-q],[-b,-q,-b,q]])face(style?.portico?marbleFace:old?brick:white,[P(u,.3,v),P(U,.3,V),P(U,h,V),P(u,h,v)],color,hypot(U-u,V-v)/4,h/4)
 B(0,h-.1,0,w+.48,.27,d+.45,band)
 let e=b+.61,f=q+.69,r=h+(old?1.76:min(2.2,d*.2)),ridge=style?.gable||old||shed?e:e*.71
 const A=P(-e,h,f),D=P(e,h,f),C=P(e,h,-f),F=P(-e,h,-f),L=P(-ridge,r,0),M=P(ridge,r,0)
 face(roof,[A,D,M,L],roofcol,e*.73,f*.37);face(roof,[C,F,L,M],roofcol,e*.73,f*.37)
 face(roof,[D,C,M],roofcol,f*.75,f*.38);face(roof,[F,A,L],roofcol,f*.75,f*.38)
 B(0,r,0,ridge*2+.28,.22,.27,roofcol)
 if(style){
  const run=e-ridge,dy=r-h,diagonal=hypot(f,run)
  for(let j of [-1,1])for(let k of [-1,1]){
   const tilt=atan2(-dy,diagonal),direction=atan2(k*f,j*run)
   inst(cube,trim,...P(j*(e+ridge)/2,(h+r)*.5+.055,k*f/2),hypot(diagonal,dy)+.1,.16,.18,a+direction,roofcol,0,tilt)
  }
  for(let k of [-1,1])B(0,h-.115,k*f,2*e,.11,.12,0xedeee8)
 }
 for(let v of [-f,f])B(0,h,v,2*e,.16,.16,roofcol)
 if(shed){B(0,2,q+.02,min(w*.7,9),4,.14,0x496680);return}
 let bays=style?.portico?3:school?floor(w/4.6):clamp(Math.round(w/3.8),2,5),ww=min(2.2,w/bays*.69)
 const balcony=style?.balcony??(!old&&(school||R()<.83)),span=school?w:min(w-.4,w*pick([.56,.9,.68])),porch=balcony?1.28:.44
 for(let i=0;i<n;i++){
 let y=unit*i+.29
 if(i>0){B(0,y,0,w+.23,.16,d+.24,color)
 if(balcony){
 B(0,y,q+.64,span,.22,1.47,band);B(0,y+.19,q+.64,span,.16,1.46,color)
 B(0,y+1.15,q+1.32,span,.08,.09,band,metal)
 for(let j=0;j<=span;j+=close?.36:1.2)B(j-span/2,y+.69,q+1.32,.055,.91,.055,band,metal)
 for(let j of [-1,1]){B(j*span/2,y+.69,q+.64,.1,.88,1.36,color);B(j*span/2,y+.67,q+1.32,.19,1.07,.18,color)}
 }}
 for(let j=0;j<bays;j++){
 let u=(j+.5)*w/bays-b,door=!i&&j===floor(bays/2)&&!school
 if(door){
 B(u,y+1.23,q+.07,2.13,2.49,.15,old?0x402a1d:0x5b3023)
 for(let s of [-1,1]){
 B(u+1.11*s,y+1.26,q+.16,.17,2.55,.05,0xc92817);B(u+.11*s,y+1.19,q+.16,.043,.33,.035,0xdea449)
 if(close){B(u+s*.54,y+1.72,q+.16,.67,.83,.04,0x804432);inst(ball,lights,...P(u+s*1.3,y+2.43,q+.55),.22,.28,.22,0,0xdf2e17)}
 }
 panel(plaque,u,y+2.54,q+.15,2.4,.38)
 B(u,y-.15,q+.58,2.6,.26,1.1,0xdcd2bf)
 }else{
 if(style?.portico&&i&&j===1)panel(windowMat,u,y+.06,q+.035,ww+.34,2.52)
 else {panel(windowMat,u,y+.81,q+.035,ww,1.75)
 if(close){B(u,y+.75,q+.11,ww+.23,.12,.23,band);B(u,y+2.66,q+.13,ww+.28,.11,.27,color)}
 if(R()<.14)panel(warm,u,y+.92,q+.05,ww*.3,1.47,0xe2bc7d)}
 }
 face(windowMat,[P(u+ww*.42,y+.89,-q-.03),P(u-ww*.42,y+.89,-q-.03),P(u-ww*.42,y+2.4,-q-.03),P(u+ww*.42,y+2.4,-q-.03)],0xd3dce1)
 }
 for(let s of [-1,1])for(let v of [-q*.46,q*.46])face(windowMat,[P((b+.035)*s,y+.9,v+s*.69),P((b+.035)*s,y+.9,v-s*.69),P((b+.035)*s,y+2.43,v-s*.69),P((b+.035)*s,y+2.43,v+s*.69)],0xe3eeee)
 }
 if(balcony){
 for(let s of [-1,1]){B(s*(span*.5-.15),h*.5,q+1.13,.3,h,.31,color);B(s*(span*.5-.15),.6,q+1.13,.46,1.2,.46,band)}
 B(0,h-.05,q+.72,span+.33,.23,1.73,band)
 }
 if(style?.portico)marblePorch(P,B,b,q,h,unit,band)
 if(!old&&close)for(let side of [-1,1]){B(side*(b-.22),h*.5,q+.02,.26,h,.08,band);B(side*b,h*.5,-q,.1,h,.12,0xebdfcd,metal)}
}
for(let obj of lots)if(!obj[7])house(obj)
const villageSeed=seed
for(let obj of lots)if(obj[7])house(obj)
seed=villageSeed
bake();flush()
const court=surface(null,0,{map:canvasTex(512,896,c=>{
 c.fillStyle='#488d78';c.fillRect(0,0,512,896);c.fillStyle='#b66747';c.strokeStyle='#f8f3d8';c.lineWidth=4;c.strokeRect(29,28,454,840)
 c.strokeRect(29,448,454,0);for(let y of [28,868]){let k=y===28?1:-1;c.fillRect(186,y,140,174*k);c.strokeRect(186,y,140,174*k)
 for(let r of [55,196]){c.beginPath();c.arc(256,y+k*(r===55?174:47),r,k===1?0:PI,k===1?PI:PI*2);c.stroke()}}
 c.beginPath();c.arc(256,448,55,0,2*PI);c.stroke()
})})
function pad(x,z,w,d,mat=stone,col=0xdfdacf,h=.082){
 let y=H(x,z)+h;face(mat,[[x-w/2,y,z+d/2],[x+w/2,y,z+d/2],[x+w/2,y,z-d/2],[x-w/2,y,z-d/2]],col,mat===court?1:w/5,mat===court?1:d/5)
}
function campus(x,z,name,large){
 let width=large?161:86
 pad(x,z,width,66)
 house([x+4,z-23,large?59:67,10,.02,large?4:3],true)
 house([x+width/2-9,z+6,large?30:24,10,PI/2+.08,3],true)
 if(large)house([x+17,z+17,41,9,.06,2],true)
 let X=x-(large?59:16)
 for(let j=0;j<(large?2:1);j++){
 let u=X+18*j;pad(u,z,16,30,court,0xffffff,.15)
 for(let k of [-1,1]){world(u,H(u,z)+1.68,z+k*14.4,.13,3.3,.13,0x16483f);world(u,H(u,z)+3.32,z+k*13.6,1.81,1.13,.12,0xffffff);world(u,H(u,z)+3.03,z+k*13.3,.5,.07,.6,0xcd4424)}
 }
 let g=x-(large?23:4)
 for(let k of [-1,1]){
 let m=k>0?x+width/2:x-width/2,n=g+5*k
 world((n+m)/2,H(x,z)+.7,z+32,abs(m-n),1.4,.34,0xeadcc9)
 world(n,H(x,z)+2,z+32,.88,4,1,0x745449)
 }
 ribbon([[g,z+31],[g,large?-535:-465]],8,0,stone,0xdddcdc,.12)
 world(g,H(x,z)+4.1,z+32,11.4,1.27,.81,0x95372a)
 frame(g,z+32,0).panel(sign(name),0,3.54,.44,9.6,1.14)
}
campus(164,-579,'秀峰中学',true);campus(-411,-514,'秀峰小学',false)
function station(){
 let x=-454,z=-271,y=H(x,z),a=1.71,{B,panel}=frame(x,z,a)
 pad(x,z,40,78)
 B(0,6.2,0,39,1.22,15,0xd4d6d1);B(0,6.9,0,39.2,.24,15.2,0x57779a)
 for(let k of [-1,1]){B(0,6.13,k*7.53,39.1,1.42,.15,0xc92c1c);B(0,5.56,k*7.64,39.1,.16,.11,0xffca3b)}
 panel(sign('中国石油   PETROCHINA','#c32518','#ffffff'),0,5.76,7.64,11,.95)
 for(let i of [-13,0,13]){
 B(i,.18,0,2,.26,12,0xc5bda6);B(i,3,0,.71,5.7,.71,0xf1eae0)
 for(let k of [-4,4]){
 B(i,1.15,k,.82,2.02,1.14,0xf3eee0);B(i,.61,k,.86,.87,1.16,0xc63127);B(i,1.64,k,.93,.61,1.12,0x2e4141)
 }}
 B(-19,3,10,.34,6,.34,0xeae4d5);B(-19,6,10,3,2,.36,0xcc3122)
}
station()
// Raised forecourt north of the junction
const deck=gateY+1.22
function gateBuilding(x,z,a,w,d,y,office){
 let {P,B,panel}=frame(x,z,a,y),q=d*.5,t=office?0xfdf9f2:0xe0ded4
 blocks.push([x,z,w/2,q,a])
 B(0,3.51,0,w,6.94,d,t);B(0,.21,0,w+.1,.43,d+.1,0x787878)
 for(let i=0;i<2;i++){
 let h=3.35*i
 for(let j=-2;j<=2;j++){
 let u=j*w/5
 if(!i&&!j){
 B(u,1.46,q+.08,2.13,2.67,.19,office?0x544438:0x3b3634)
 if(office){panel(windowMat,0,.54,q+.19,1.96,2.04);B(0,1.48,q+.21,.065,2.6,.08,0xd8d5ce)}
 }else panel(windowMat,u,h+.96,q+.04,1.84,1.7,office?0xe9f4fb:0x879494)
 panel(windowMat,u,h+.93,-q-.04,1.53,1.69,0xd7e4e3)
 B(u,h+2.74,q+.08,2.18,.09,.24,0x918c83)
 }
 for(let s of [-1,1])for(let v of [-1.8,1.8])face(windowMat,[P((w/2+.04)*s,h+.94,v+s*.72),P((w/2+.04)*s,h+.94,v-s*.72),P((w/2+.04)*s,h+2.68,v-s*.72),P((w/2+.04)*s,h+2.68,v+s*.72)],0xbcc9c9)
 B(0,h+3.29,0,w+.35,.18,d+.35,0x98948b)
 }
 B(0,7,0,w+.33,.22,d+.38,0xb6b2a8)
 for(let s of [-1,1]){
 B(0,7.51,s*q,w,.86,.2,t);B(s*w/2,7.51,0,.2,.86,d,t)
 B(0,7.98,s*q,w+.28,.1,.29,0x8b8883);B(s*w/2,7.98,0,.29,.1,d+.23,0x8b8883)
 }
 if(office){
 B(0,3.16,q+.68,6.88,.21,1.56,0xaba8a3)
 panel(sign('村民委员会','#904029','#ffe5aa'),0,3.18,q+1.49,6.64,.95)
 for(let s of [-1,1])B(s*3.19,1.52,q+1.22,.26,3.13,.26,0xb3a597)
 }else{
 for(let j=0;j<27;j++){let u=sin(j*73)*w*.46,k=(1+cos(j*87))*1.1;B(u,.29+k,q+.016,.28+.18*sin(j),.46+k*.14,.03,0xc1bfb5)}
 }
}
gateBuilding(-429.8,-343.1,Math.PI/2,20.6,9.5,deck,true)
gateBuilding(-414,-345,1.735,18.9,7.7,gateY,false)
// Former clinic, separate from the white two-storey building. Height and finishes illustrative.
{
 const x=-403.2,z=-344.6,a=1.65,{P,B,panel}=frame(x,z,a,gateY)
 blocks.push([x,z,6.5,3.25,a])
 B(0,1.82,0,13,3.64,6.5,0xd5d0ba);B(0,.36,0,13.12,.72,6.61,0x838376)
 B(0,3.69,0,13.54,.27,7.04,0x6a6963)
 for(let s of [-1,1]){
 face(slate,[P(-6.88,3.8,3.72*s),P(6.88,3.8,3.72*s),P(6.88,5,0),P(-6.88,5,0)],0x797c82,5,1.5)
 face(white,[P(6.5*s,3.65,-3.24),P(6.5*s,3.65,3.24),P(6.5*s,4.96,0)],0xa8a797)
 panel(windowMat,s*3.85,1.02,3.29,2.12,1.48,0x777870)
 panel(windowMat,s*3.85,1.02,-3.29,2.12,1.48,0x777870)
 for(let k of [-1,1])face(windowMat,[P(6.53*s,1,k*1.52-.78),P(6.53*s,1,k*1.52+.78),P(6.53*s,2.52,k*1.52+.78),P(6.53*s,2.52,k*1.52-.78)],0x858987)
 }
 B(0,5.02,0,13.87,.16,.22,0x535253);B(0,1.31,3.29,1.88,2.62,.12,0x504b42)
 B(0,2.97,3.72,3.65,.2,1.16,0x98937d)
 shade(x,z,9,5,a)
}
world(-442,gateY+.56,-341.7,35,1.29,24.8,0x8d8a80)
pad(-442,-341.7,35,24.8,stone,0xebebe8,1.23)
for(let j=0;j<7;j++){
 let h=.12+(7-j)*.158
 world(-437,gateY+h*.5,-329.18+j*.368,8.8,h,.4,0xc3bdb1)
 world(-437,gateY+h,-329+j*.368,8.8,.038,.05,0xf4eee4)
}
for(let s of [-1,1]){
 for(let j=0;j<=2;j++)world(-437+s*4.23,deck+.42-j*.47,-329.26+j*1.16,.078,.91,.078,0xbfc3be,0,metal)
 inst(cube,metal,-437+s*4.23,deck+.39,-328.1,.092,.092,2.67,0,0xc8cdce,.389)
}
const blue=0x31749b,gold=0xf3bc39
for(let x of [-455,-451.5,-448]){
 let z=-336
 world(x,deck+.86,z,.14,1.72,.14,blue)
 for(let s of [-1,1]){
 let hoop=new T.Mesh(new T.TorusGeometry(.405,.038,7,24),new T.MeshStandardMaterial({color:gold}))
 hoop.position.set(x+s*.51,deck+1.32,z);hoop.castShadow=true;scene.add(hoop)
 world(x+s*.5,deck+1.32,z,.78,.052,.056,gold);world(x+s*.51,deck+1.32,z,.046,.78,.056,gold)
 }
}
for(let j=0;j<4;j++){
 let x=-454.5+2.2*(j%2),z=-352+Math.floor(j/2)*2.12
 for(let k of [-1,1])world(x+k*.58,deck+.78,z,.1,1.56,.1,blue)
 world(x,deck+1.5,z,1.22,.09,.09,gold)
 for(let s of [-1,1]){world(x+s*.34,deck+.67,z,.065,1.04,.065,blue);world(x+s*.29,deck+.22,z,.42,.11,.74,gold)}
}
function groundY(x,z){
 if(gardenArea(x,z)){
  const [u,v]=yardUV(x,z)
  if(abs(u)<2.58&&v>=5.3&&v<10.23)return bendHeight+(v<9.54?.32:v<9.9?.255:.19)
  return H(x,z)+.13*clamp(min(23-v,10+v,24+u,36-u),0,1)
 }
 if(x>=-459.5&&x<=-424.5&&z>=-354.1&&z<=-329.3)return deck
 if(abs(x+437)<4.5&&z>=-329.4&&z<=-326.7)return gateY+clamp((-326.7-z)*.45,.08,1.22)
 return H(x,z)
}
function wall(x,z,X,Z,height){
 let n=Math.ceil(hypot(X-x,Z-z)/3.6),a=atan2(Z-z,X-x)
 for(let k=0;k<n;k++){
 let u=mix(x,X,(k+.5)/n),v=mix(z,Z,(k+.5)/n),y=H(u,v)
 world(u,y+height*.44,v,hypot(X-x,Z-z)/n+.08,height*1.13,.31,0xd6c7ae,a);world(u,y+height,v,hypot(X-x,Z-z)/n+.11,.1,.43,0x625d54,a)
 if(k%2===0)world(u,y+height*.53,v,.44,height+.25,.44,0xe5d6bc,a)
 }}
wall(-450,-321,-426,-320,.81);wall(-426,-320,-396,-320,1.39);wall(-391,-320,-364,-318,1.39)
wall(-364,-318,-365,-284,1.4);wall(-365,-284,-424,-282,1.4);wall(-424,-282,-426,-320,1.4)
for(let x of [-396,-391]){world(x,gateY+1.1,-320,.53,2.2,.53,0xe2ddcb);world(x,gateY+2.24,-320,.67,.14,.67,0x535c58)}
const pine=new T.ConeGeometry(.65,1,9)
for(let [x,z]of [[-422,-315],[-418,-312],[-423,-297],[-368,-314],[-369,-305],[-390,-289],[-394,-286]]){
 inst(rod,trim,x,gateY+3.8,z,.21,7.6,.21,0,0x675338)
 for(let j=0;j<6;j++)inst(pine,leaves,x,gateY+4.1+j*1.11,z,1.75-j*.25,3.25,1.75-j*.25,j,0x355e3f+j*0x030501)
 shade(x,z,4,4)
}
pad(-377,-301,18,24,earth,0xa99177)
for(let i=0;i<8;i++){
 world(-384+i*2,gateY+.17,-301,1.49,.23,22,0x826240)
 for(let j=0;j<23;j++)inst(clumpForGarden(),trim,-384+i*2,gateY+.43,-311+j*.92,.61,.36,.45,j,i%3===0?0x779835:0x4c822f)
}
function clumpForGarden(){return ball}
pad(-374,-353,46,47,earth,0xbca16a)
for(let i=0;i<22;i++){
 let X=-396+i*2.08
 world(X,gateY+.143,-353,1.84,.16,46,i%3?0x8caa4b:0xadc155)
 world(X,gateY+.23,-353,.21,.21,46,0x58773c)
}

house([-212,-1092,18,9,-.45,2])
// Blue-grey roof runs NNE to SSW. Adjacent sheds have separate ridges.
function workshop(x,z,L,D,a,h,c){
 const {P,B}=frame(x,z,a)
 const q=D/2,b=L/2,r=Math.atan2(D*.125,q+.48)
 blocks.push([x,z,b,q,a]);shade(x,z,b*1.33,q*1.7,a)
 B(0,h*.5-.08,0,L,h+.12,D,0xc1c6c5)
 B(0,.67,0,L+.11,1.45,D+.11,0x87847c)
 for(let s of [-1,1]){
 let f=s*(q+.045)
 B(0,h-.25,f,L+.25,.48,.14,0x6e8088)
 for(let j=0;j<Math.floor(L/5);j++){
 let u=-b+2.6+j*5
 B(u,h*.72,f,3.95,1.34,.06,0x455866)
 for(let k of [-1,0,1])B(u+k,h*.72,f,.05,1.34,.1,0xa6a399)
 B(u-2.35,h*.49,f,.23,h,.26,0xd6d6ce)
 }
 for(let j=0;j<L;j+=1.4)B(j-b,h*.45,f,.057,h*.9,.09,0x898f90)
 let slope=Math.hypot(q+.48,D*.125)
 inst(cube,metal,...P(0,h+D*.0625,s*(q+.48)*.5),L+.94,.18,slope,a,c,r*s)
 for(let j=0;j<L;j+=1.13)inst(cube,metal,...P(j-b,h+D*.0625+.117,s*(q+.48)*.5),.07,.066,slope,a,0x6c8290,r*s)
 B(b*s,2.42,0,.12,min(h*.83,4.75),D*.58,0x41596a)
 for(let k=0;k<16;k++)B((b+.08)*s,.56+k*.25,0,.06,.04,D*.58,0x687984)
 face(white,[P(b*s,h,-q),P(b*s,h,q),P(b*s,h+D*.125,0)],0xc1c7cb)
 }
 B(0,h+D*.125,0,L+1.05,.22,.38,0x8a9aa3)
}
// Local walls follow the ground. Gaps face the two vehicle approaches.
const boundary=[yardXY(-24.8,6.6),[-257,-269],[-250,-292],[-238,-296],[-231,-401],[-200,-405],[-169,-398.85],[-154,-388],[-143,-385],[-130,-373],[-126,-333],[-138,-301],[-153,-282],[-163,-273],[-184,-269],yardXY(-20.05,-7.15),yardXY(-20.05,6.6)]
const millWalls=[]
const millSkin=new T.MeshStandardMaterial({map:tex('white_plaster_02'),normalMap:tex('white_plaster_02_n'),normalScale:new T.Vector2(.26,.26),roughness:.91})
finish(millSkin,'diffuseColor.rgb=(diffuseColor.rgb*.47+.29)*vec3(.99,.98,.94);')
function encloseMill(){
 const top=4.12
 for(let i=1;i<boundary.length;i++){
  if(i===8)continue
  let [a,b]=boundary[i-1],[c,d]=boundary[i],L=hypot(c-a,d-b),angle=atan2(d-b,c-a),n=Math.ceil(L/3.8)
  millWalls.push([a,b,c-a,d-b,L*L])
  for(let k=0;k<n;k++){
   let t=(k+.5)/n,x=mix(a,c,t),z=mix(b,d,t),y=H(x,z)
   world(x,y+top*.5-.15,z,L/n+.04,top+.3,.32,k%3===0?0xe7e5df:0xd9d6ce,angle,millSkin)
   world(x,y+.27,z,L/n+.04,.83,.375,0x80817a,angle)
   world(x,y+top,z,L/n+.08,.16,.5,0x73787a,angle)
   let u=mix(a,c,k/n),v=mix(b,d,k/n)
   world(u,H(u,v)+top/2,v,.39,top+.19,.51,0xbcbcb3,angle)
  }
 }
 for(let k of [0,7,8,16]){
  const [a,b]=boundary[k],y=H(a,b)
  world(a,y+2.24,b,.79,4.52,.79,0xa7a498)
  world(a,y+4.51,b,.91,.18,.91,0x535857)
 }
 // Subdivide the mill yard so the paving follows the slope down towards the lane.
 const border=boundary.map(([x,z])=>new T.Vector2(x,z)),geo=new T.BufferGeometry(),verts=[],uv=[]
 function pave(a,b,c){
  const len=Math.max(a.distanceTo(b),b.distanceTo(c),c.distanceTo(a))
  if(len>5){
   let m=a.clone().lerp(b,.5),n=b.clone().lerp(c,.5),o=c.clone().lerp(a,.5)
   pave(a,m,o);pave(m,b,n);pave(o,n,c);pave(m,n,o);return
  }
  for(let p of [a,c,b]){verts.push(p.x,H(p.x,p.y)+.054,p.y);uv.push(p.x*.21,p.y*.21)}
 }
 for(let tri of T.ShapeUtils.triangulateShape(border,[]))pave(...tri.map(i=>border[i]))
 geo.setAttribute('position',new T.Float32BufferAttribute(verts,3));geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));geo.computeVertexNormals()
 const floor=new T.Mesh(geo,new T.MeshStandardMaterial({side:T.DoubleSide,color:0xeeeae0,map:tex('concrete_floor_01'),roughness:.95}))
 floor.receiveShadow=true;scene.add(floor)
}
encloseMill()
function hitsMill(x,z,r){
 if(x<-260||x>-122||z<-409||z>-248)return false
 return millWalls.some(([a,b,u,v,l])=>{let t=clamp(((x-a)*u+(z-b)*v)/l,0,1);return hypot(x-a-t*u,z-b-t*v)<r+.26})
}


workshop(-179,-343,74,22,1.758,13,0x556f91)
workshop(-190,-289,33,13,1.755,7,0x798691)
workshop(-211,-377,34,20,1.78,7.4,0x4a6483)
workshop(-223,-326,24,12,1.72,6,0x818d85)
workshop(-164,-299,36,8,1.76,6.3,0x97a4a9)
workshop(-147,-317,26,11,1.91,7.1,0x5f7482)
workshop(-231,-273.8,42,18,.34,7.5,0x74838b)
// Dimensions tied to the historical local assessment, table 5-5.
// Silo positions, diameter, ladders and conveyors are estimates.
const siloBody=new T.CylinderGeometry(1,1,1,36),coneTop=new T.CylinderGeometry(.26,1,1,32)
const concrete=new T.MeshStandardMaterial({roughness:.91,map:tex('concrete_floor_01'),normalMap:tex('concrete_floor_01_n'),normalScale:new T.Vector2(.22,.22)})
finish(concrete,'diffuseColor.rgb=vec3(dot(diffuseColor.rgb,vec3(.2,.65,.15))*.64+.31)*vec3(1.,.99,.95);')
function barrel(x,z,r,h,steel=false,stack=false){
 let y=H(x,z),col=steel?0x99a2a6:0xb9b8ad,cap=steel?1.58:.42,mat=steel?metal:concrete
 const drum=(u,k,w,c,m=trim)=>inst(siloBody,m,x,y+u,z,w,k,w,0,c)
 blocks.push([x,z,r,r,0]);shade(x,z,r*1.9,r*1.9)
 drum((h-cap)/2,h-cap,r,col,mat);drum(.51,1.09,r+.15,0x7d7972)
 for(let j=2.6;j<h-cap;j+=steel?1.6:4.2)drum(j,.096,r+.033,steel?0x657077:0x97968e)
 if(steel)inst(coneTop,metal,x,y+h-.79,z,r+.08,1.58,r+.08,0,0xc3c5c8)
 else drum(h-.22,.44,r+.13,0x777c79)
 drum(h+.23,.56,.66,0x707675)
 if(stack)inst(siloBody,metal,x+.81,y+h+1.5,z-.38,.32,3,.32,0,0x6c7172)
 if(!steel){
 for(let i=0;i<18;i++){
 let a=i*PI/9,b=a+PI/18
 world(x+r*.93*cos(a),y+h+.54,z+r*.93*sin(a),.061,1.08,.061,0x6a6354)
 world(x+r*.917*cos(b),y+h+1.06,z+r*.917*sin(b),r*.33,.073,.07,0xb28a4f,b+PI/2)
 }
 for(let k of [-.28,.28])world(x+k,y+h*.5,z+r+.11,.046,h,.051,0x5e6564)
 for(let j=.5;j<h;j+=.51)world(x,y+j,z+r+.13,.61,.043,.045,0x656769)
 }}
function gallery(x,z,X,Z,h){
 let dx=X-x,dz=Z-z,a=atan2(dz,dx),l=hypot(dx,dz),y=20+h
 world((x+X)/2,y,(z+Z)/2,l,.69,1.53,0x737e86,a,metal)
 for(let k of [-1,1]){
 world((x+X)/2-k*.71*sin(a),y+.99,(z+Z)/2+k*.71*cos(a),l,.084,.085,0xc2a55a,a)
 for(let t=0;t<l;t+=2.6)world(x+t*cos(a)-k*.71*sin(a),y+.65,z+t*sin(a)+k*.71*cos(a),.06,.69,.067,0x676e6b)
 }}
for(let k=0;k<2;k++){
 for(let i=0;i<3;i++)barrel(-190+8.2*i,-394.5+8.5*k,3.93,25.8,false,i===1)
 gallery(-191,-394.5+8.5*k,-167,-394.5+8.5*k,26.53)
}
for(let j=0;j<5;j++)barrel(-200.2-j*1.64,-354+j*8.1,3.67,25.8,false,j===1||j===3)
for(let j=0;j<4;j++)barrel(-174.7-j*1.53,-310+j*7.9,3.49,25.8,false,j===0||j===3)
for(let j=0;j<3;j++)for(let k=0;k<2;k++)barrel(-156+j*-1.42+6.2*k,-356+j*6.5,2.85,23.34,true,j===0)
gallery(-200,-355,-207,-321,26.53);gallery(-175,-312,-180,-285,26.53)
gallery(-203,-337,-175,-311,26.53);gallery(-201,-355,-182,-386,26.53)
for(let [x,z]of [[-167,-389],[-191,-330]]){
 world(x,32.9,z,4.4,25.8,5.15,0xaaaab0)
 world(x,45.56,z,5.2,.46,5.96,0x545f69)
 for(let j=0;j<7;j++)world(x,23+j*3.42,z+2.59,2,.88,.11,0x485b62)
}

const treeMat=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.43,map:canvasTex(128,128,c=>{
 for(let i=0;i<470;i++){let a=R()*PI*2,r=55*Math.sqrt(R()),v=floor(145+R()*110);c.fillStyle='rgb('+[v,v,v]+')';c.beginPath();c.ellipse(64+r*sin(a),64+r*cos(a),3+R()*6,1.5+R()*3,a,0,2*PI);c.fill()}
})}),clump=new T.DodecahedronGeometry(1,0),twig=new T.PlaneGeometry(1,1)
function blocked(x,z,r=.4){if(fenceCollision(x,z,r)||hitsMill(x,z,r))return true;for(let [X,Z,w,d,a]of blocks){if(abs(x-X)>w+d+4||abs(z-Z)>w+d+4)continue
 let u=x-X,v=z-Z;if(abs(u*cos(a)+v*sin(a))<w+r&&abs(v*cos(a)-u*sin(a)-.49)<d+r+.52)return true}return false}
for(let [x,z]of [[-422,-315],[-418,-312],[-423,-297],[-368,-314],[-369,-305],[-390,-289],[-394,-286]]){
 for(let j=0;j<66;j++){
 let a=j*2.4+x*.4,k=1-j/69,d=k*1.67+.13
 inst(twig,treeMat,x+cos(a)*d,gateY+3.1+j*.111,z+sin(a)*d,1.17+2.3*k,.98+k*.46,1,a+PI/2,0x497344+j*0x010000,-.2-k*.6,sin(j)*.32)
 }}
function clearFront(x,z){
 if(gardenArea(x,z))return true
 return lots.some(o=>{
 if(!o[7])return false
 const [a,b,w,d,r]=o,u=(x-a)*cos(r)+(z-b)*sin(r),v=(z-b)*cos(r)-(x-a)*sin(r)
 return abs(u)<w*.59&&v>=d*.4&&v<d*.5+11
 })
}
function tree(x,z,h,near,flower=false){
 const col=flower?pick([0xf6c8bc,0xffdfdc,0xf1b6b5]):pick([0x4d792d,0x5f882d,0x779838,0x9ea941,0x477446,0x447248,0x65913d]),y=H(x,z)
 if(near){
 inst(rod,trim,x,y+h*.34,z,h*.035,h*.77,h*.035,0,0x62523a)
 shade(x,z,h*.56,h*.52)
 for(let i=0;i<8;i++){let a=i*2.4,r=h*R()*.28,b=h*(.62+R()*.33),s=h*(.46+R()*.21)
 for(let j=0;j<2;j++)inst(twig,treeMat,x+sin(a)*r,y+b,z+cos(a)*r,s,s,s,a+j*PI/2,col,R()*.9-.45,R()-.5)
 }
 }
 if(!near)inst(clump,leaves,x,y+h*.69,z,h*.42,h*.5,h*.46,R()*6,col)
}
for(let i=0;i<4350;i++){
 let x=R()*840-540,z=R()*970-663,n=nearest(x,z)
 if(clearFront(x,z)||worksArea(x,z)||entranceArea(x,z)||n.d<n.w/2+2||waterAt(x,z)>=0||blocked(x,z,2)||abs(x+453)<39&&abs(z+272)<68||abs(x-164)<90&&abs(z+579)<38||abs(x+411)<49&&abs(z+514)<40)continue
 if((x>280||z>143||z< -136&&x>0||x< -220)&&R()>.29)continue
 tree(x,z,4.2+R()*7,true,R()<.09)
}
for(let i=0;i<21500;i++){
 let x=R()*3450-1760,z=R()*3100-1690;if(x>-530&&x<332&&z>-660&&z<200||waterAt(x,z)>=0)continue
 let density=sin(x/67)+cos(z/71)+sin(z/42+x/115)
 if(density<1.23&&base(x,z)<25||nearest(x,z).d<10||blocked(x,z,3))continue
 tree(x,z,6+R()*12,abs(x)<490&&abs(z)<930)
}
for(let i=0;i<2;i++)for(let j=-7;j<=7;j++){tree(164+j*10,-607+i*53,5+R()*3,true);if(abs(j)<4)tree(-411+j*11,-487,5+R()*2,true)}
for(let [x,z]of [[-462,-339],[-421,-354],[-453,-369],[-405,-330]])tree(x,z,6,true)
for(let [w,p]of roads.slice(2,5)){
 let last
 for(let k=1;k<p.length;k+=2){
 let [x,z]=p[k],[a,b]=p[k-1],l=hypot(x-a,z-b);x+=(z-b)/l*(w/2+.84);z-=(p[k][0]-a)/l*(w/2+.84)
 if(gardenArea(x,z)){[x,z]=yardXY(35.8,16.67)}
 if(abs(x+434)<3&&abs(z+327)<5){x=-424;z=-327.5}let y=H(x,z);inst(rod,trim,x,y+3.8,z,.13,7.8,.13,0,0xb6abab);world(x,y+7.23,z,1.63,.1,.15,0x544e42)
 if(last)for(let v of [-.58,.58]){let ps=[]
 for(let i=0;i<=10;i++){let t=i/10;ps.push(new V(mix(last[0],x,t)+v,mix(last[1],y,t)+7.32-2.8*t*(1-t),mix(last[2],z,t)))}
 scene.add(new T.Line(new T.BufferGeometry().setFromPoints(ps),new T.LineBasicMaterial({color:0x3e3931,transparent:true,opacity:.52})))}
 last=[x,y,z]
 }}
bake();flush()
const POI=[
 ['堆上林家',0,0,'秀峰村 秀丰村 村庄',229],['进村岔路口',-473,-326,'左转 矮墙',91],['村口村委会',-439,-343,'退役军人服务站 村委 台阶 健身坪',66],
 ['秀丰加油站',-454,-264,'中国石油 中石油 秀峰加油站',115],['秀峰中学',151,-574,'燕子山 学校',195],['秀峰小学',-410,-513,'学校',162],['村西水塘',-279,107,'水库 鱼塘',378],
 ['巩背村',236,11,'村组',151],['矾背堆上组',-182,-238,'村组 巩背村堆上组 矾背村堆上组 堆上林家 蓝顶 橙顶 柚子树 院子 小路',mobile?108:53],['巩背村林家组',-40,-228,'村组',174],['跃进组',50,73,'巩背村',139],
 ['秀丰超市',-498,-449,'商店',110],['红圆商店',-453,-429,'商铺',110],['谭丽商店',-494,-375,'商铺',110],['乡厨土菜',-500,-234,'餐饮',110],['秀峰水泥厂',-180,-338,'厂房 工厂 秀丰水泥厂',214],['陈家湾',-157,-579,'地名',198],['秀丰村村委会（地图标注）',-206,-1106,'竹市镇 村民委员会',214],['东向门',-57,-719,'地名',185],['天露塘',-646,134,'地名',221],['村口田边',-388,-325,'农田 松树 菜园 围墙',103],['原卫生所',-403.2,-344.6,'废弃卫生所 旧卫生所 诊所',64],['白色旧楼',-414,-345,'两层白楼 废弃白楼',65],['水泥塔',-199,-336,'筒仓 圆筒库 水泥厂高塔',132]]
// Small retaining walls, courtyard aprons and paths follow each estimated facade.
for(let [x,z,w,d,a,t]of lots){
 if(hypot(x,z)>760||entranceArea(x,z)||gardenArea(x,z))continue
 let c=cos(a),s=sin(a),xx=x-s*d*.56,zz=z+c*d*.56,near=nearest(xx,zz)
 let D=clamp(near.d-near.w/2,.65,t===1?2.6:5.6),W=w*.51
 if(near.d<2)continue
 let v=(u,q)=>{let X=xx+c*u-s*q,Z=zz+s*u+c*q;return [X,H(X,Z)+.105,Z]}
 for(let k=0;k<4;k++)for(let j=0;j<3;j++){
 let u=-W+k*W*.5,l=u+.5*W,h=j*D/3-.48,f=h+D/3
 face(stone,[v(u,f),v(l,f),v(l,h),v(u,h)],0xdedacf,W/8,D/12)
 }
 if(near.d<34&&near.d>D+1){
 let start=v(0,D-.5);if(!blocked((start[0]+near.x)*.5,(start[2]+near.z)*.5,.25))ribbon([[start[0],start[2]],[near.x,near.z]],t===1?1.2:2.1,0,stone,0xcecbc2,.085)
 }
 if(D>3&&t===3&&R()<.6){
 let A=v(-W,.25),B=v(-W,D);wall(A[0],A[2],B[0],B[2],.83)
 let [X,Y,Z]=B;world(X,Y+.6,Z,.52,1.28,.52,0xbab4a5,a);world(X,Y+1.29,Z,.68,.12,.68,0x605c50,a)
 }
}
for(let [X,Z,r,n] of [[-125,-93,37,79],[-107,-203,54,63],[-54,44,23,21],[202,41,30,30],[92,-591,31,24],[-343,-139,52,21],[8,-351,65,90],[-250,-290,90,60],[137,92,28,14],[350,-186,110,128]]){
 for(let i=0;i<n;i++){
 let x=X+(R()-.5)*r*2,z=Z+(R()-.5)*r*2
 if(!clearFront(x,z)&&!worksArea(x,z)&&!entranceArea(x,z)&&nearest(x,z).d>4.5&&!blocked(x,z,1)&&waterAt(x,z)<0&&!(abs(x-164)<85&&abs(z+579)<35))tree(x,z,4+R()*8,true,R()<.045)
 }}
function shrub(x,z,s){
 let col=pick([0x7d9b37,0x849b45,0x819742,0x486f39])
 for(let i=0;i<4;i++)inst(twig,treeMat,x+sin(i*1.6)*s*.28,H(x,z)+s*.38,z+cos(i*1.6)*s*.28,s*1.55,s*1.43,1,i*1.3,col,R()*.72,R()-.5)
}
function verge(x,z){
 if(gardenArea(x,z))return false
 if(abs(x+437)<5&&abs(z+327)<4)return false
 if(abs(x+453)<22&&abs(z+272)<41||abs(x-164)<85&&abs(z+579)<34||abs(x+411)<45&&abs(z+514)<35)return false
 let n=nearest(x,z);return n.d>n.w*.5+.8
}
const herb=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.45,map:canvasTex(128,96,c=>{
 for(let i=0;i<155;i++){let x=R()*128,y=R()*68+4;c.fillStyle=pick(['#c8de89','#7b9d4e','#efec9a','#afca78']);c.beginPath();c.moveTo(x,96);c.lineTo(x+1,96);c.lineTo(x+R()*20-10,y);c.closePath();c.fill()}
})})
for(let [w,p]of roads.slice(0,9)){
 for(let i=1;i<p.length;i++){
 let [a,b]=p[i-1],[c,d]=p[i],L=hypot(c-a,d-b),u=(c-a)/L,v=(d-b)/L
 for(let j=0;j<L;j+=1.25){
 let k=(R()<.5?1:-1)*(w*.5+.62+R()*1.6),x=a+u*j-v*k,z=b+v*j+u*k
 if(abs(x)>620||abs(z)>740||waterAt(x,z)>=0||blocked(x,z,.55)||!verge(x,z))continue
 let h=.25+R()*.58
 inst(twig,herb,x,H(x,z)+h*.35,z,1.72,h,1,atan2(v,u)+R()*.54,0xd2e588)
 if(R()<.17)shrub(x,z,.52+R()*.44)
 }}}
let shore=ponds[0]
for(let i=0;i<shore.length;i++){
 let [a,b]=shore[i],[c,d]=shore[(i+1)%shore.length],L=hypot(c-a,d-b),u=(c-a)/L,v=(d-b)/L
 for(let j=0;j<L;j+=1.25){
 let x=a+u*j+R()*1.5,z=b+v*j+R()*1.5,h=1.22+R()*.8
 inst(twig,herb,x,lakes[0]+h*.36,z,2,h,1,atan2(v,u),0xdbd785)
 if(R()<.72)inst(clump,leaves,x,lakes[0]-.08,z,1+R(),R()*.72+.24,1.1,R(),pick([0x77735a,0x817f6e,0x6e8c48]))
 if(R()<.055&&nearest(x,z).d>7)tree(x,z,6+7*R(),true)
 }}
for(let i=0;i<1100;i++){
 let x=(R()-.5)*570-39,z=(R()-.5)*435-62
 if(gardenArea(x,z)||worksArea(x,z)||entranceArea(x,z)||nearest(x,z).d<5||waterAt(x,z)>=0||blocked(x,z,3))continue
 let s=.26+R()*1.2
 if(verge(x,z))shrub(x,z,s)
}
bake();flush()
// Roadside entrance with low masonry end posts
for(let x of [-450,-426]){let z=x===-450?-321:-320;world(x,H(x,z)+.52,z,.49,1.04,.51,0xd6c7ae);world(x,H(x,z)+1.08,z,.58,.12,.6,0x55554d)}
flush()
// The fences use a continuous tiled plinth with open iron panels.
function buildYards(){
 const {P,B}=frame(-191.7,-248.8,bendAngle,bendHeight),ivory=0xf1e9d6,grey=0x605d59,iron=0x344148
 function bar(u,v,w,d,base,height,col,m=trim){B(u,base+height*.5,v,w,height,d,col,m)}
 function post(u,v,gate=false){
  let size=gate?.52:.32,h=gate?1.88:1.35
  bar(u,v,size,size,0,h,ivory,marble)
  for(let j=.18;j<h;j+=.29)bar(u,v,size+.006,size+.006,j,.012,0xbdb4a5)
  bar(u,v,size+.07,size+.07,h,.075,grey)
  bar(u,v,size+.015,size+.015,h+.075,.06,ivory,marble)
  if(gate){
   bar(u,v,.24,.24,h+.135,.10,iron)
   inst(ball,lights,...P(u,h+.358,v),.17,.19,.17,0,0xffedbf)
  }
 }
 function fence(u,v,run,turn=false){
  let n=Math.ceil(run/2.49)
  const piece=(at,w,d,b,h,col,m)=>turn?bar(u,v+at,d,w,b,h,col,m):bar(u+at,v,w,d,b,h,col,m)
  barriers.push([u+(turn?0:run/2),v+(turn?run/2:0),turn?.14:run/2,turn?run/2:.14])
  piece(run/2,run,.212,0,.52,ivory,marble)
  piece(run/2,run,.244,.055,.1,grey)
  piece(run/2,run,.227,.317,.014,0xbcb4ab)
  piece(run/2,run,.264,.504,.062,grey)
  let count=Math.ceil(run/.58)
  for(let i=1;i<count;i++)piece(run*i/count,.012,.224,.145,.36,0xb3aba0)
  for(let h of [.62,1.11,1.23])piece(run/2,run,.053,h,.049,iron,metal)
  for(let k=0;k<=n;k++){
   let y=k*run/n
   post(u+(turn?0:y),v+(turn?y:0))
   if(k===n)break
   let divisions=Math.ceil(run/n/.17)
   for(let j=1;j<divisions;j++)piece(y+run/n*j/divisions,.031,.031,.586,.68,iron,metal)
  }
 }
 function yard(left,right,back,front,gate){
  const w=right-left,d=front-back,c=(left+right)/2
  bar(c,(front+back)/2,w,d,-.16,.287,0xb5ada0)
  face(stone,[P(left,.13,front),P(right,.13,front),P(right,.13,back),P(left,.13,back)],0xf7f4ee,w/4,d/4)
  for(let i=left+2.7;i<right;i+=2.7)bar(i,(front+back)/2,.018,d,.132,.005,0xa9a29b)
  for(let i=back+2.7;i<front;i+=2.7)bar(c,i,w,.018,.132,.005,0xa9a29b)
  const side=gate===0?right:left,other=gate===0?left:right,at=9.1
  fence(left,back,w);fence(left,front,w);fence(other,back,d,true)
  fence(side,back,at-2.02-back,true);fence(side,at+2.02,front-at-2.02,true)
  for(let k of [-1,1])post(side,at+k*2.02,true)
  bar(side,at,1.03,3.58,.065,.074,0xb4b0a3)
  for(let k of [-1,1]){
   const u=side+(gate===0?-1:1)*.89,v=at+k*1.75
   for(let j=0;j<12;j++)bar(u+(j-5.5)*.139,v,.031,.037,.23,1.32,iron,metal)
   for(let h of [.2,.42,1.33,1.55])bar(u,v,1.72,.052,h,.052,iron,metal)
   barriers.push([u,v,.86,.047])
  }
 }
 yard(-8.5,11.1,-7,13.64,0)
 yard(14.55,34,-6.5,15.38,25.4)
 const green=[0x366329,0x478130,0x659837,0x598834,0x417429]
 // Three citrus trees in soil pockets on the street edge.
 for(let [u,v,scale] of [[16.85,13.12,1.03],[21.18,13.18,.93],[30.94,13.04,1.09]]){
  bar(u,v,2.25,2.1,.14,.19,0xb99d7e)
  bar(u,v,2.06,1.92,.319,.025,0x645135)
  inst(rod,trim,...P(u,1.25,v),.132,2.39,.132,0,0x64533a)
  barriers.push([u,v,.25,.25])
  for(let j=0;j<5;j++){
   let r=j*2.4
   inst(rod,trim,...P(u+.45*cos(r),1.98,v+.45*sin(r)),.062,1.68,.062,r+bendAngle,0x76573a,0,-.64)
  }
  for(let j=0;j<63;j++){
   let r=j*2.4+u,t=(j+.5)/63,l=1.64*Math.sqrt(1-t*t)*scale
   const pos=P(u+cos(r)*l,scale*(2.04+1.76*t),v+sin(r)*l)
   inst(twig,treeMat,...pos,1.62,1.53,1,r,green[j%5],.22+sin(r)*.45,r)
   if(j<20){
    inst(ball,leaves,...P(u+cos(r)*l*.57,2.73*scale,v+sin(r)*l*.57),.58,.55,.61,r,green[j%5])
    if(j%2===0)inst(ball,trim,...P(u+cos(r)*l*1.045,scale*(1.87+sin(r*25)*.15+t),v+sin(r)*l*1.045),.125,.14,.125,r,0xb8c357)
   }
  }
  for(let j=0;j<7;j++)inst(ball,leaves,...P(u+.79*cos(j),.39,v+.58*sin(j)),.32,.24,.34,j,green[j%5])
 }
 // Low mesh run and a lean-to on the workshop side.
 const L=-19.6,U=-9.45,Z=-6.4,F=6.8
 face(earth,[P(L,.11,F),P(U,.11,F),P(U,.11,Z),P(L,.11,Z)],0xe7cc9e,2,3)
 for(let v of [Z,F])for(let i=0;i<=5;i++)bar(mix(L,U,i/5),v,.1,.11,.04,1.46,grey)
 for(let u of [L,U])for(let i=1;i<7;i++)bar(u,mix(Z,F,i/7),.1,.11,.04,1.46,grey)
 for(let v of [Z,F]){
  barriers.push([(L+U)/2,v,(U-L)/2,.055])
  for(let h=.14;h<1.53;h+=.15)bar((L+U)/2,v,U-L,.018,h,.018,iron)
  for(let i=L;i<U;i+=.16)bar(i,v,.016,.016,.08,1.42,iron)
 }
 for(let u of [L,U]){
  barriers.push([u,(Z+F)/2,.055,(F-Z)/2])
  for(let h=.14;h<1.53;h+=.15)bar(u,(F+Z)/2,.018,F-Z,h,.018,iron)
  for(let i=Z;i<F;i+=.16)bar(u,i,.016,.016,.08,1.42,iron)
 }
 bar(-15,-4.58,6.8,2.95,.12,1.86,0xa3865e)
 inst(cube,metal,...P(-15,2.09,-4.55),7.37,.16,3.87,bendAngle,0x697473,.12)
 for(let i=0;i<3;i++)bar(-17.3+2.2*i,-3.06,1.44,.1,.16,1.37,0x453625)
 bar(-16.18,2.64,3.3,1.8,.11,.29,0x8a8e86);bar(-16.18,2.64,3.09,1.61,.39,.026,0x578e93)
 for(let i=0;i<10;i++){
  let duck=i<4,u=duck?-16.2+1.14*cos(i*3.65):-14+.52*(i-4)+sin(i*27),v=duck?2.61+.52*sin(i*3.65):.68+2.49*sin(i*2.3),a=i*2.4
  let h=duck?.52:.38,bird=duck?0xf5efe4:i%2?0x986341:0xc4924d
  let part=(r,y,w,b,d,c)=>inst(ball,trim,...P(u+r*cos(a),h+y,v+r*sin(a)),w,b,d,a+bendAngle,c)
  part(0,0,.27,.17,.161,bird);part(.19,.186,.098,.114,.096,bird)
  part(.29,.17,.082,.035,.057,0xef9e33)
  for(let side of [-1,1]){
    inst(ball,trim,...P(u+.22*cos(a)-.086*side*sin(a),h+.21,v+.22*sin(a)+.086*side*cos(a)),.016,.016,.016,0,0x282421)
    if(!duck)inst(rod,trim,...P(u-.07*side*sin(a),.18,v+.07*side*cos(a)),.019,.154,.019,0,0xd59b3b)
  }
  if(!duck){part(.18,.294,.068,.047,.038,0xb53020);part(-.19,.084,.119,.133,.088,0x353932)}
 }
}
buildYards()
bake();flush()

const car=new T.Group();scene.add(car)
function part(x,y,z,w,h,d,c,geom=cube){
 let m=new T.Mesh(geom,new T.MeshStandardMaterial({color:c,roughness:.35,metalness:.26}));m.position.set(x,y,z);m.scale.set(w,h,d);m.castShadow=true;car.add(m);return m
}
part(0,.67,0,1.79,.61,4.01,0xf6f0de);part(0,1.16,.15,1.6,.62,2.48,0x263943);part(0,1.51,.13,1.69,.1,2.46,0xe4e6dc)
part(0,.36,0,1.76,.17,4.1,0x282c2b);part(0,.71,2.02,.51,.17,.02,0x205ca1)
for(let s of [-1,1]){part(.65*s,.8,2.01,.45,.17,.04,0xbe2f1d);part(.65*s,.8,-2.01,.45,.18,.04,0xffefac);part(.82*s,1.25,.12,.07,.52,.12,0xd8ded9);part(.82*s,1.24,1.31,.08,.54,.13,0xeae8dc);for(let z of [-1.34,1.32]){part(.86*s,.37,z,.36,.24,.36,0x202025,rod).rotation.z=PI/2;part(.99*s,.37,z,.19,.04,.19,0xa3a9ae,rod).rotation.z=PI/2}}
const rainGeo=new T.BufferGeometry(),drops=new Float32Array(1800*6)
for(let i=0;i<drops.length;i+=6){drops[i]=R()*70-35;drops[i+1]=R()*45-19;drops[i+2]=R()*70-35}
rainGeo.setAttribute('position',new T.BufferAttribute(drops,3))
const rain=new T.LineSegments(rainGeo,new T.LineBasicMaterial({color:0xe8f5ff,transparent:true,opacity:.37}));rain.frustumCulled=false;scene.add(rain)
const skies=[['春晴',0x438cce,0xddeeee,0xffefd0,3.07,1.72,.00099,[-.75,.91,.44]],['薄雾',0x95bfc5,0xf0eee0,0xfff0d1,1.54,2,.0042,[.7,.51,.44]],['暮色',0x766c95,0xffbc84,0xffa463,2.88,1.13,.00155,[-1,.35,.16]],['夜色',0x06182a,0x334763,0x81a6df,.65,.47,.0017,[.4,.82,.25]],['春雨',0x556b79,0xa1b5bc,0xc7d5e6,.75,1.72,.0031,[-.6,.91,.44]]]
let shadowX=1e5,shadowZ=0,skyID=0
function weather(i){
 skyID=i;let [label,top,horizon,light,s,h,d,dir]=skies[i];$('sky').textContent=label;$('seasons').hidden=true;U.top.value.set(top);U.horizon.value.set(horizon);U.dir.value.set(...dir).normalize();U.cloud.value=i===3?.04:i===4?.24:.94
 scene.fog.color.set(horizon);scene.fog.density=d;water.uniforms.density.value=d;water.uniforms.tone.value.set([0x71b7c0,0x87ada8,0xda9a75,0x183149,0x57909d][i])
 sun.color.set(light);sun.intensity=s;hemi.intensity=h;warm.emissiveIntensity=lights.emissiveIntensity=i===3?3:i===2?.9:.02;paving.roughness=stone.roughness=i===4?.32:.82;rain.visible=i===4;shadowX=1e6
}
skies.forEach(([s],i)=>{let b=document.createElement('button');b.textContent=s;b.onclick=()=>weather(i);$('seasons').append(b)});weather(0)
let mode='air',x=0,z=0,yaw=-.76,pitch=.385,range=229,focus=0,speed=0,showTags=true,time=0,toast=0,ax=0,az=0,shown=false,dist=0,lastUI=0
const keys={},route=new T.CatmullRomCurve3(lanes[0][1].slice(0,-1).map(([a,b])=>new V(a,0,b)),true),routeLen=route.getLength(),entryRoute=new T.CatmullRomCurve3([[-483,-410],[-477,-375],[-474,-344],[-471,-331],[-464,-326],...lanes[1][1].slice(1),lanes[0][1][1]].map(([a,b])=>new V(a,0,b))),entryLen=entryRoute.getLength()
const schoolPoints=[...lanes[22][1],...major[1][1].slice(6,15),[141,-534.4]]
const tourBends=[]
for(let i=0;i<schoolPoints.length;i++){
 const [a,b]=schoolPoints[i]
 if(i){
  const [c,d]=schoolPoints[i-1],steps=Math.ceil(hypot(a-c,b-d)/3.6)
  for(let j=1;j<steps;j++)tourBends.push(new V(mix(c,a,j/steps),0,mix(d,b,j/steps)))
 }
 tourBends.push(new V(a,0,b))
}
const schoolPath=new T.CatmullRomCurve3(tourBends)
schoolPath.arcLengthDivisions=2400
const schoolLength=schoolPath.getLength()
const schoolAt=d=>schoolPath.getPointAt(clamp(d/schoolLength,0,1))
const tell=s=>{$('hint').textContent=s;$('hint').style.opacity=1;toast=time+4.6}
function switchMode(m,anchor=true){
 let prev=mode;mode=m;speed=0;shadowX=1e5
 if(m==='air'&&prev!=='air'){range=178;pitch=.63;$('place').textContent=POI[focus][0]}
 if(m==='tour'){dist=focus>=1&&focus<=3?-entryLen:0;pitch=.23;tell(focus===8?'穿过院间小路 · 经水泥厂东侧到秀峰中学':dist<0?'前方左转进村 · 左边村委会，右边矮墙':'沿村道绕行 · 选进村岔路口可从大路出发')}
 if(m==='walk'||m==='drive'){
 if(anchor&&(prev==='air'||prev==='tour')){let r=nearest(x,z,m==='drive'?3:0);x=r.x;z=r.z;yaw=atan2(r.u,-r.v);if(focus===0&&hypot(x,z)<100){x=-14.8;z=-76;yaw=-3.04}if(focus===8&&hypot(x+165,z+231)<88){[x,z]=yardXY(12.82,18);yaw=m==='walk'?bendAngle:2.13}if(focus===15||focus===23){x=-204.2;z=-237.3;yaw=.235}if((focus===1||focus===2)&&abs(x+450)<60){x=-465;z=-326;yaw=1.62;if(focus===2&&m==='walk'){x=-439.4;z=-324.1;yaw=.44}}}
 pitch=m==='walk'?(focus===8?-.045:(focus===15||focus===23)?-.24:.065):.2
 tell(mobile?'左侧移动 · 右侧滑动转向':'WASD 或方向键移动 · 拖动转向 · 空格刹车')
 }
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('on',b.dataset.mode===mode))
 $('stick').hidden=!mobile||m==='air'||m==='tour';$('pad').hidden=!mobile||m!=='drive'
}
const links=['linjia','entrance','office','fuel','school','primary','pond','gongbei','duishang','linjia-group','yuejin','shop','hongyuan','tanli','kitchen','cement','chenjiawan','committee','dongxiang','tianlu','garden','clinic','old-house','silos']
function jump(i){
 focus=i;toast=0;document.querySelector('[data-mode=tour]').textContent=i===8?'▷ 去中学':'▷ 环村游';history.replaceState(null,'','#'+(links[i]||i));switchMode('air');let p=POI[i];x=p[1];z=p[2];range=p[4];pitch=i===0?.385:i===8?.51:.54;yaw=i===8?.38:i===23?.89:i===15?-.92:i===21||i===22?.44:i===2?1.19:i===20?1.18:i===3?1.16:i===1?1.09:i===0?-.76:-.23
 $('place').textContent=p[0];$('results').hidden=true;$('mini').classList.remove('big');$('query').blur()
 if(i===1)tell('从小学方向沿大路南行 · 左转进村')
 if(i===2)tell('正门朝大路 · 从村路上台阶到健身坪')
 if(i===23)tell('历史环评库顶高 25.8 米 · 塔位估建')
 if(i===15)tell('蓝灰色长屋顶 · 厂区按影像近似重建')
 if(i===21)tell('白楼靠田的一侧 · 旧址示意')
 if(i===20)tell('沿路向东 · 左手农田，右手松树围院')
}
function list(q=''){
 $('list').replaceChildren();
 [8,...POI.map((_,i)=>i).filter(i=>i!==8)].forEach(i=>{const [name,X,Z,kw]=POI[i];if(!(name+kw).includes(q))return
 let b=document.createElement('button');b.innerHTML=name+'<small>'+Math.round(hypot(X-x,Z-z))+' m</small>';b.onclick=()=>jump(i);$('list').append(b)})
 if(!$('list').childElementCount)$('list').textContent=q.includes('石化')?'竹市站在漫游范围外，点问号查看地图入口。':'没有找到这个地名'
}
$('query').oninput=e=>list(e.target.value.trim());$('query').onkeydown=e=>{if(e.key==='Enter')$('list').querySelector('button')?.click()}
$('search').onclick=()=>{$('results').hidden=!$('results').hidden;if(!$('results').hidden){list();$('query').value='';$('query').focus()}}
$('weather').onclick=()=>$('seasons').hidden=!$('seasons').hidden
$('home').onclick=()=>jump(8);$('help').onclick=()=>document.querySelector('dialog').showModal();$('close').onclick=()=>document.querySelector('dialog').close()
$('label').onclick=()=>{showTags=!showTags;$('label').classList.toggle('on',!showTags);$('tags').hidden=!showTags}
$('expand').onclick=()=>$('mini').classList.toggle('big')
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>switchMode(b.dataset.mode))
let tags=POI.map(([name,X,Z],i)=>{let b=document.createElement('button');b.textContent=name;b.onclick=()=>jump(i);$('tags').append(b);return b})
const map=$('map'),ctx=map.getContext('2d')
let zoom=1,mx=0,mz=0
function distant(i){
 let [,X,Z]=POI[i],d=hypot(x-X,z-Z)
 if(d>83)return true
 for(let j=4;j<d-6;j+=3)if(blocked(mix(x,X,j/d),mix(z,Z,j/d),-.25))return true
 return false
}
function detailedBend(){return mode!=="air"||range<155&&hypot(x+165,z+231)<100}
function updateUI(){
 if(mode!=='air'){
 let k=0,score=Infinity
 POI.forEach(([,X,Z],i)=>{let d=hypot(x-X,z-Z);if(i===2&&abs(x+442)<18&&abs(z+340)<20)d=0;if(d<score){score=d;k=i}})
 $('place').textContent=score<175?POI[k][0]:'秀峰村'
 }
 let big=$('mini').classList.contains('big');zoom=big?.195:clamp(128/range,.24,.92);mx=big?-130:x;mz=big?-417:z
 const pt=(a,b)=>[248+(a-mx)*zoom,185+(b-mz)*zoom]
 ctx.fillStyle='#c3cfa8';ctx.fillRect(0,0,496,370)
 function path(p){ctx.beginPath();for(let a of p)ctx.lineTo(...pt(...a))}
 for(let p of ponds){path(p);ctx.fillStyle='#73a9af';ctx.fill()}
 ctx.fillStyle='#928773';for(let [a,b,w,d]of blocks){let [u,v]=pt(a,b);ctx.fillRect(u-w*zoom,v-d*zoom,2*w*zoom,2*d*zoom)}
 for(let [w,p]of roads){path(p);ctx.strokeStyle=w>6?'#f1ba6b':'#fff8dc';ctx.lineWidth=max(2,zoom*w);ctx.stroke()}
 if(focus===8){
  path(schoolPoints);ctx.strokeStyle='#c2562e';ctx.lineWidth=big?3:4;ctx.lineJoin='round';ctx.stroke()
  for(let [a,b] of [schoolPoints[0],schoolPoints.at(-1)]){ctx.beginPath();ctx.arc(...pt(a,b),5,0,PI*2);ctx.fillStyle='#af4223';ctx.fill()}
 }
 ctx.strokeStyle='#5d574b';ctx.lineWidth=1.5
 for(const [a,b,u,v] of millWalls){path([[a,b],[a+u,b+v]]);ctx.stroke()}
 if(big){ctx.fillStyle='#263c31';ctx.font='10px sans-serif';for(let i of [0,3,4,5,6,7,8,17])ctx.fillText(POI[i][0],...pt(POI[i][1],POI[i][2]))}
 ctx.save();ctx.translate(...pt(x,z));ctx.rotate(yaw);ctx.fillStyle='#b13f23';ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(0,-18);ctx.lineTo(12,12);ctx.lineTo(0,7);ctx.lineTo(-12,12);ctx.closePath();ctx.stroke();ctx.fill();ctx.restore()
 let used=[];cam.updateMatrixWorld()
 for(let i of [focus,...POI.map((_,i)=>i).filter(i=>i!==focus)]){
 let el=tags[i];el.hidden=true;el.style.display='none'
 if((mode==='walk'||mode==='drive')&&(distant(i)||i>=11&&i<=15))continue
 if(i===8&&detailedBend())continue
 if(mode==='tour'&&focus===8){
  const atCampus=i===4&&schoolLength-dist<96
  const besideMill=i===15&&dist>56&&dist<144
  if(!atCampus&&!besideMill)continue
 }
 if(!showTags||used.length>=(mobile?4:8))continue
 let [,a,b]=POI[i],p=new V(a,H(a,b)+(i===6?3:i===1?3:i===2?10:i===21?6:i===22?9:i===23?30:17),b),d=cam.position.distanceTo(p);if(d>max(440,range*1.6)||d<18)continue
 p.project(cam);let u=(1+p.x)*innerWidth/2,v=(1-p.y)*innerHeight/2,L=POI[i][0].length*6+12
 if((mode==='walk'||mode==='drive')&&d>145||p.z>1||p.z<0||(i===20&&focus!==20)||u<L||u>innerWidth-L||v<100||v>innerHeight-90||used.some(([m,n,k])=>abs(m-u)<k+L&&abs(n-v)<42))continue
 used.push([u,v,L]);el.style.cssText='left:'+u+'px;top:'+v+'px;transform:translate(-50%,-100%)';el.hidden=false;el.classList.toggle('current',focus===i)
 }}
map.onclick=e=>{let r=map.getBoundingClientRect();switchMode('air');x=mx+((e.clientX-r.left)*496/r.width-248)/zoom;z=mz+((e.clientY-r.top)*370/r.height-185)/zoom;range=190;$('mini').classList.remove('big')}
let fingers=new Map(),gap=0
const view=$('view')
view.oncontextmenu=e=>e.preventDefault()
view.onpointerdown=e=>{$('results').hidden=$('seasons').hidden=true;$('mini').classList.remove('big');view.setPointerCapture(e.pointerId);fingers.set(e.pointerId,[e.clientX,e.clientY]);gap=0}
view.onpointermove=e=>{
 if(!fingers.has(e.pointerId))return;let [u,v]=fingers.get(e.pointerId),dx=e.clientX-u,dy=e.clientY-v;fingers.set(e.pointerId,[e.clientX,e.clientY])
 if(mode==='tour')return
 if(mode==='air'&&(e.buttons===2||e.shiftKey||fingers.size===2)){
 if(fingers.size===2){let [a,b]=[...fingers.values()],g=hypot(a[0]-b[0],a[1]-b[1]);if(gap&&g)range=clamp(range*gap/g,21,1400);gap=g}
 x-=(cos(yaw)*dx+sin(yaw)*dy)*range/innerHeight;z-=(sin(yaw)*dx-cos(yaw)*dy)*range/innerHeight
 }else{yaw+=dx*.005;pitch=clamp(pitch+dy*.004,mode==='air'?.13:-1.1,1.49)}}
view.onpointercancel=view.onpointerup=e=>fingers.delete(e.pointerId)
view.onwheel=e=>{if(mode==='air')range=clamp(range*Math.exp(e.deltaY*.0012),21,1400)}
onkeydown=e=>{if(document.activeElement===$('query')||document.querySelector('dialog').open)return;keys[e.key.toLowerCase()]=1;if(e.key==='Escape'){$('results').hidden=$('seasons').hidden=true;$('mini').classList.remove('big');switchMode('air')}}
onkeyup=e=>keys[e.key.toLowerCase()]=0;onblur=()=>{for(let k in keys)keys[k]=0;ax=az=0}
const stick=$('stick')
stick.onpointerdown=e=>{stick.setPointerCapture(e.pointerId);stick.onpointermove(e)}
stick.onpointermove=e=>{if(!stick.hasPointerCapture(e.pointerId))return;let r=stick.getBoundingClientRect();ax=clamp((e.clientX-r.left-48)/34,-1,1);az=clamp((r.top+48-e.clientY)/34,-1,1);stick.firstChild.style.transform='translate('+ax*30+'px,'+(-az*30)+'px)'}
stick.onpointerup=stick.onpointercancel=()=>{ax=az=0;stick.firstChild.style.transform=''}
document.querySelectorAll('#pad button').forEach(b=>{b.onpointerdown=e=>{b.setPointerCapture(e.pointerId);keys[b.dataset.k]=1};b.onpointerup=b.onpointercancel=()=>keys[b.dataset.k]=0})
function resize(){cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix();render.setPixelRatio(min(devicePixelRatio,mobile?1.4:1.55,1850/innerWidth));render.setSize(innerWidth,innerHeight)}
onresize=resize;resize()
function visitHash(){let slug=location.hash.slice(1);if(slug){let i=links.includes(slug)?links.indexOf(slug):Number(slug);if(POI[i]){jump(i);return}}jump(8)}
visitHash();window.addEventListener("hashchange",visitHash)
const target=new V(),desired=new V()
let last=performance.now(),look=new V()
function tick(now){
 let dt=min(.08,(now-last)/1000);last=now;time+=dt;U.time.value=ripple.value=time
 if(time>toast)$('hint').style.opacity=0
 let k=(a,b)=>keys[a]||keys[b]||0,fw=k('w','arrowup')-k('s','arrowdown')+az,rt=k('d','arrowright')-k('a','arrowleft')+ax
 if(mode==='tour'&&focus===8){
 dist=min(schoolLength,dist+dt*(2.8+7.2*clamp((dist-38)/35,0,1)))
 const p=schoolAt(dist),q=schoolAt(dist+2.6)
 x=p.x;z=p.z;yaw=atan2(q.x-x,p.z-q.z)
 if(dist>=schoolLength)jump(4)
 }else if(mode==='tour'){
 dist=(dist+dt*(dist<0?11:9))%routeLen;let pathAt=t=>t<0?entryRoute.getPointAt((entryLen+t)/(entryLen+35)):route.getPointAt((t%routeLen)/routeLen),p=pathAt(dist),q=pathAt(dist+15)
 x=p.x;z=p.z;yaw=atan2(q.x-x,p.z-q.z)
 }else{
 let driving=mode==='drive',air=mode==='air'
 if(driving){yaw+=rt*dt*1.38*(speed<0?-1:1);speed=mix(speed,keys[' ']?0:clamp(fw,-1,1)*(fw<0?5:14),1-Math.exp(-dt*(keys[' ']?14:2.1)));rt=0}
 else speed=air?range*.65:keys.shift?6:3
 let ds=speed*dt,u=driving?1:fw,X=x+ds*(sin(yaw)*u+cos(yaw)*rt),Z=z+ds*(-cos(yaw)*u+sin(yaw)*rt)
 if(air||!blocked(X,Z,driving?1.33:.24)&&waterAt(X,Z)<0){x=X;z=Z}else speed=0
 }
 x=clamp(x,-1300,1190);z=clamp(z,-1530,970)
 let y=groundY(x,z),air=mode==='air',drive=mode==='drive',tour=mode==='tour',back=air?range:drive?5.8:tour?16:0
 car.visible=drive;car.position.set(x,y+.14,z);car.rotation.y=-yaw
 desired.set(x-sin(yaw)*back*cos(pitch),y+(air?3:tour?11:drive?2.14:1.75)+sin(pitch)*back,z+cos(yaw)*back*cos(pitch))
 desired.y=max(desired.y,H(desired.x,desired.z)+1.45)
 target.set(x,y+(air?3:tour?7:drive?1.35:1.75),z)
 if(mode==='walk')target.add(new V(sin(yaw)*cos(pitch),-sin(pitch),-cos(yaw)*cos(pitch)))
 if(tour&&focus===8){
  const rise=clamp((dist-33)/46,0,1),q=schoolAt(dist+2.95+rise*9)
  desired.set(x,y+2.12+rise*4.9,z)
  target.set(q.x,groundY(q.x,q.z)+2.12+rise*2.3,q.z)
 }
 let ease=shown?1-Math.exp(-dt*(air?8:tour?5:18)):1
 cam.position.lerp(desired,ease);look.lerp(target,ease);cam.lookAt(look);sky.position.copy(cam.position)
 const r=air?clamp(range*.71,68,490):tour?96:62
 if(hypot(x-shadowX,z-shadowZ)>r*.31||abs(sun.shadow.camera.right-r)>r*.26){
 shadowX=x;shadowZ=z;sun.target.position.set(x,y,z);sun.position.copy(sun.target.position).addScaledVector(U.dir.value,r*2.5)
 Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:.5,far:r*5});sun.shadow.camera.updateProjectionMatrix();render.shadowMap.needsUpdate=true
 }
 if(rain.visible){rain.position.copy(cam.position);for(let i=0;i<drops.length;i+=6){drops[i+1]-=dt*17;if(drops[i+1]<-19)drops[i+1]+=45;drops[i+3]=drops[i]+.08;drops[i+4]=drops[i+1]-.67;drops[i+5]=drops[i+2]}rainGeo.attributes.position.needsUpdate=true}
 render.render(scene,cam)
 if(!shown){$('load').remove();shown=true;if(!location.hash&&focus!==8)tell(mobile?'滑动转向 · 双指缩放 · 点击地名定位':'拖动环顾 · 滚轮缩放 · 点击地名定位')}
 if(lastUI===0||time-lastUI>.075){updateUI();lastUI=time}
 requestAnimationFrame(tick)
}
requestAnimationFrame(tick)
