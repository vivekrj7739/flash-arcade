import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';
const mount=document.getElementById('scene'), overlay=document.getElementById('overlay'), scoreEl=document.getElementById('score'), speedEl=document.getElementById('speed');
const scene=new THREE.Scene();scene.background=new THREE.Color(0x080b18);scene.fog=new THREE.Fog(0x080b18,18,90);
const camera=new THREE.PerspectiveCamera(65,1,0.1,150);camera.position.set(0,7,12);camera.lookAt(0,0,-8);
const renderer=new THREE.WebGLRenderer({antialias:true});renderer.setPixelRatio(Math.min(devicePixelRatio,2));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;renderer.outputColorSpace=THREE.SRGBColorSpace;mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0x9ecbff,0x161020,2));
const keyLight=new THREE.DirectionalLight(0xffffff,2.6);keyLight.position.set(-5,12,7);keyLight.castShadow=true;keyLight.shadow.mapSize.set(1024,1024);keyLight.shadow.camera.left=-12;keyLight.shadow.camera.right=12;keyLight.shadow.camera.top=12;keyLight.shadow.camera.bottom=-12;scene.add(keyLight);
const roadMat=new THREE.MeshStandardMaterial({color:0x171c31,roughness:.8});
const road=new THREE.Mesh(new THREE.PlaneGeometry(13,120),roadMat);road.rotation.x=-Math.PI/2;road.position.z=-42;road.receiveShadow=true;scene.add(road);
const edgeMat=new THREE.MeshStandardMaterial({color:0x48e9f5,emissive:0x087b91,emissiveIntensity:1.5});
for(const x of [-6.5,6.5]){const edge=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,120),edgeMat);edge.position.set(x,.08,-42);scene.add(edge)}
const laneMat=new THREE.MeshStandardMaterial({color:0xa77bff,emissive:0x6139c9,emissiveIntensity:1.2});
const laneMarks=[];for(let z=5;z>-100;z-=8)for(const x of [-2.15,2.15]){const m=new THREE.Mesh(new THREE.BoxGeometry(.07,.035,3),laneMat);m.position.set(x,.04,z);scene.add(m);laneMarks.push(m)}
const car=new THREE.Group();
const paint=new THREE.MeshPhysicalMaterial({color:0x18bfcf,metalness:.72,roughness:.18,clearcoat:1,clearcoatRoughness:.08,emissive:0x064a66,emissiveIntensity:.65});
const carbon=new THREE.MeshStandardMaterial({color:0x090e18,metalness:.55,roughness:.32});
const glass=new THREE.MeshPhysicalMaterial({color:0x17344d,metalness:.15,roughness:.08,transmission:.12,transparent:true,opacity:.92,clearcoat:.8});
const body=new THREE.Mesh(new THREE.BoxGeometry(1.72,.42,2.9),paint);body.position.y=.68;body.scale.set(1,.78,1);body.castShadow=true;body.receiveShadow=true;car.add(body);
const nose=new THREE.Mesh(new THREE.BoxGeometry(1.48,.25,1.15),paint);nose.position.set(0,.72,1.05);nose.rotation.x=-.08;nose.castShadow=true;car.add(nose);
const hood=new THREE.Mesh(new THREE.BoxGeometry(1.36,.09,.9),paint);hood.position.set(0,.98,.72);hood.rotation.x=-.10;hood.castShadow=true;car.add(hood);
const cabin=new THREE.Mesh(new THREE.BoxGeometry(1.08,.58,1.25),glass);cabin.position.set(0,1.18,-.22);cabin.castShadow=true;car.add(cabin);
const roof=new THREE.Mesh(new THREE.BoxGeometry(.98,.08,.72),carbon);roof.position.set(0,1.49,-.34);roof.castShadow=true;car.add(roof);
const splitter=new THREE.Mesh(new THREE.BoxGeometry(1.82,.08,.32),carbon);splitter.position.set(0,.38,1.52);splitter.castShadow=true;car.add(splitter);
const rearDiffuser=new THREE.Mesh(new THREE.BoxGeometry(1.65,.12,.34),carbon);rearDiffuser.position.set(0,.39,-1.48);rearDiffuser.castShadow=true;car.add(rearDiffuser);
const spoilerWing=new THREE.Mesh(new THREE.BoxGeometry(1.62,.09,.32),carbon);spoilerWing.position.set(0,1.25,-1.24);spoilerWing.castShadow=true;car.add(spoilerWing);
for(const x of [-.65,.65]){const spoilerStand=new THREE.Mesh(new THREE.BoxGeometry(.08,.42,.08),carbon);spoilerStand.position.set(x,1.05,-1.18);car.add(spoilerStand)}
const sideSkirtMat=new THREE.MeshStandardMaterial({color:0x0c8e9c,metalness:.8,roughness:.25,emissive:0x08737d,emissiveIntensity:.35});
for(const x of [-.88,.88]){const skirt=new THREE.Mesh(new THREE.BoxGeometry(.12,.12,2.55),sideSkirtMat);skirt.position.set(x,.48,0);skirt.castShadow=true;car.add(skirt)}
const wheelMat=new THREE.MeshStandardMaterial({color:0x06070b,roughness:.38,metalness:.15});
const rimMat=new THREE.MeshStandardMaterial({color:0xa7bdcb,metalness:.95,roughness:.16});
const brakeMat=new THREE.MeshStandardMaterial({color:0x35d9eb,emissive:0x087a96,emissiveIntensity:1.2});
const wheels=[];
for(const x of [-.91,.91])for(const z of [-.94,.94]){const wheel=new THREE.Group();const tire=new THREE.Mesh(new THREE.CylinderGeometry(.36,.36,.24,32),wheelMat);tire.rotation.z=Math.PI/2;tire.castShadow=true;wheel.add(tire);const rim=new THREE.Mesh(new THREE.CylinderGeometry(.23,.23,.25,12),rimMat);rim.rotation.z=Math.PI/2;wheel.add(rim);const hub=new THREE.Mesh(new THREE.CylinderGeometry(.07,.07,.26,16),brakeMat);hub.rotation.z=Math.PI/2;wheel.add(hub);wheel.position.set(x,.39,z);car.add(wheel);wheels.push(wheel)}
const headlightMat=new THREE.MeshStandardMaterial({color:0xd9fbff,emissive:0x72efff,emissiveIntensity:5});
const taillightMat=new THREE.MeshStandardMaterial({color:0xff315f,emissive:0xff174e,emissiveIntensity:4});
for(const x of [-.58,.58]){const headlight=new THREE.Mesh(new THREE.BoxGeometry(.38,.10,.05),headlightMat);headlight.position.set(x,.72,1.51);car.add(headlight);const taillight=new THREE.Mesh(new THREE.BoxGeometry(.42,.11,.05),taillightMat);taillight.position.set(x,.74,-1.48);car.add(taillight)}
const underglow=new THREE.Mesh(new THREE.CircleGeometry(1.45,32),new THREE.MeshBasicMaterial({color:0x35dff1,transparent:true,opacity:.22,side:THREE.DoubleSide,depthWrite:false}));underglow.rotation.x=-Math.PI/2;underglow.position.y=.12;car.add(underglow);
car.position.set(0,0,5);scene.add(car);
const underlight=new THREE.PointLight(0x35dff1,2.5,7,2);underlight.position.set(0,.18,5);scene.add(underlight);
const obstacles=[];const obstacleMat=new THREE.MeshStandardMaterial({color:0xff4f9a,emissive:0x9b174f,emissiveIntensity:1.4});
function spawnObstacle(z=-65){const o=new THREE.Mesh(new THREE.BoxGeometry(1.45,1.1,1.5),obstacleMat);o.position.set((Math.floor(Math.random()*3)-1)*2.15,.65,z);scene.add(o);obstacles.push(o)}
for(let i=0;i<6;i++)spawnObstacle(-35-i*15);
let running=false,score=0,steer=0,velocity=0,last=0,spawnTimer=0,shownScore=-1;
function resize(){const w=mount.clientWidth,h=Math.max(300,Math.min(innerHeight*.65,560));renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix()}addEventListener('resize',resize);resize();
const keys={};addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(['ArrowLeft','ArrowRight',' '].includes(e.key))e.preventDefault()});addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
function hold(id,dir){const el=document.getElementById(id);el.addEventListener('pointerdown',e=>{e.preventDefault();steer=dir;el.setPointerCapture(e.pointerId)});['pointerup','pointercancel','lostpointercapture'].forEach(ev=>el.addEventListener(ev,()=>{if(steer===dir)steer=0}))}hold('left',-1);hold('right',1);
const arcade=ArcadeCore.initGame({id:'neon-drive',title:'Neon Drive',restart:start});
function start(){score=0;shownScore=0;scoreEl.textContent='DISTANCE: 0';arcade.setScore(0,{sound:false});running=true;overlay.style.display='none';car.position.x=0;obstacles.forEach((o,i)=>{o.position.z=-35-i*15;o.position.x=(Math.floor(Math.random()*3)-1)*2.15})}
document.getElementById('start').onclick=start;
function end(){if(!running)return;running=false;arcade.setScore(Math.floor(score),{sound:false});arcade.finish('gameover');overlay.style.display='grid';overlay.querySelector('p.eyebrow').textContent='RUN OVER';overlay.querySelector('h2').textContent='CRASH!';overlay.querySelector('p:not(.eyebrow)').textContent='Distance: '+Math.floor(score)+' m. Try again and beat your record.';overlay.querySelector('button').textContent='PLAY AGAIN'}
function animate(t){requestAnimationFrame(animate);const dt=Math.min((t-last)/1000||0,.04);last=t;if(running){const direction=(keys.arrowleft||keys.a?-1:0)+(keys.arrowright||keys.d?1:0)||steer;car.position.x=THREE.MathUtils.clamp(car.position.x+direction*8*dt,-4.3,4.3);car.rotation.z=THREE.MathUtils.lerp(car.rotation.z,-direction*.12,.12);car.rotation.y=THREE.MathUtils.lerp(car.rotation.y,-direction*.055,.10);wheels.forEach(wheel=>wheel.rotation.x-=velocity*.012*dt);underlight.position.x=car.position.x;underlight.position.z=car.position.z;score+=dt*22;velocity=100+Math.min(score,100);spawnTimer+=dt;
laneMarks.forEach(m=>{m.position.z+=velocity*.12*dt;if(m.position.z>8)m.position.z-=104});
obstacles.forEach(o=>{o.position.z+=velocity*.12*dt;if(o.position.z>9){o.position.z=-85-Math.random()*20;o.position.x=(Math.floor(Math.random()*3)-1)*2.15}if(Math.abs(o.position.z-car.position.z)<1.45&&Math.abs(o.position.x-car.position.x)<1.25)end()});
const distance=Math.floor(score);if(distance!==shownScore){shownScore=distance;scoreEl.textContent='DISTANCE: '+distance;arcade.setScore(distance,{sound:false})}speedEl.textContent='SPEED '+Math.floor(velocity)+' KM/H';
}renderer.render(scene,camera)}requestAnimationFrame(animate);
