(function(){
  const loading=document.getElementById('loading');
  const message=document.getElementById('message');
  const isMobile=('ontouchstart' in window)||navigator.maxTouchPoints>0;
  if(!window.THREE){loading.textContent='3D kitabxanası yüklənmədi. İnternet bağlantısını yoxla.';return;}
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0x9bc8d4);
  scene.fog=new THREE.Fog(0x9bc8d4,24,65);
  const camera=new THREE.PerspectiveCamera(60,innerWidth/innerHeight,.1,100);
  const renderer=new THREE.WebGLRenderer({antialias:false,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,1.25));
  renderer.setSize(innerWidth,innerHeight);
  renderer.shadowMap.enabled=false;
  document.body.insertBefore(renderer.domElement,document.getElementById('game'));
  scene.add(new THREE.HemisphereLight(0xffffff,0x71836d,2));
  const sun=new THREE.DirectionalLight(0xffffff,1.15);sun.position.set(-8,15,8);scene.add(sun);
  const mat=(color)=>new THREE.MeshLambertMaterial({color});
  function box(w,h,d,color,x,y,z){const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),mat(color));m.position.set(x,y,z);scene.add(m);return m;}
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(100,100),mat(0x75a66a));ground.rotation.x=-Math.PI/2;ground.position.y=-.06;scene.add(ground);
  // Roads and pavements
  box(8,.08,48,0x777d80,0,.01,0);box(12,.1,8,0x9a9b91,0,.02,-8);
  for(let z=-22;z<24;z+=5)box(.12,.025,2.2,0xf2e6b5,0,.07,z);
  // Trees
  function tree(x,z){const trunk=new THREE.Mesh(new THREE.CylinderGeometry(.12,.18,1.25,5),mat(0x76513a));trunk.position.set(x,.62,z);scene.add(trunk);const crown=new THREE.Mesh(new THREE.IcosahedronGeometry(.85,1),mat(0x397b4c));crown.position.set(x,1.75,z);scene.add(crown);}
  [[-6,-5],[-6,2],[-6,11],[6,-5],[6,4],[6,13],[-10,16],[10,-15]].forEach(p=>tree(p[0],p[1]));
  // Main house
  box(6,3.5,5,0xe7d6b9,-5,1.75,-9);
  const roof=new THREE.Mesh(new THREE.ConeGeometry(4.5,2.4,4),mat(0x8d5145));roof.rotation.y=Math.PI/4;roof.position.set(-5,4.65,-9);scene.add(roof);
  box(1.1,2,.12,0x684b38,-5,1,-6.43);
  box(1.05,1,.12,0x9fd1df,-7,2,-6.43);box(1.05,1,.12,0x9fd1df,-3,2,-6.43);
  // Small shop
  box(4,2.8,3.5,0xd6b46f,5,1.4,-13);box(4.3,.35,3.8,0x4d6c82,5,2.95,-13);
  box(1.2,1.5,.12,0x8bc3cf,5,1,-11.2);
  // Park bench
  box(1.8,.16,.5,0x865c3c,2,.65,5);box(1.8,.65,.15,0x865c3c,2,1,5.2);
  // Player, stylized human proportions
  const player=new THREE.Group();scene.add(player);
  const skin=mat(0xe2ad86),shirt=mat(0x426d91),pants=mat(0x303d50),hair=mat(0x49352b),shoe=mat(0x292d32);
  function part(geo,material,x,y,z){const m=new THREE.Mesh(geo,material);m.position.set(x,y,z);player.add(m);return m;}
  const torso=part(new THREE.CylinderGeometry(.27,.34,.78,7),shirt,0,1.22,0);
  part(new THREE.SphereGeometry(.25,8,7),skin,0,1.83,0);
  part(new THREE.SphereGeometry(.255,8,6,0,Math.PI*2,0,Math.PI/2),hair,0,1.96,0);
  const armL=part(new THREE.CylinderGeometry(.09,.11,.65,6),skin,-.39,1.25,0);
  const armR=part(new THREE.CylinderGeometry(.09,.11,.65,6),skin,.39,1.25,0);
  const legL=part(new THREE.CylinderGeometry(.12,.14,.62,6),pants,-.16,.48,0);
  const legR=part(new THREE.CylinderGeometry(.12,.14,.62,6),pants,.16,.48,0);
  part(new THREE.BoxGeometry(.22,.12,.38),shoe,-.16,.12,.06);part(new THREE.BoxGeometry(.22,.12,.38),shoe,.16,.12,.06);
  player.position.set(0,0,4);
  let energy=82,mood=78,hunger=72,money=250,inside=false;
  let joy={x:0,y:0},keys={},yaw=0,camYaw=0,camPitch=.22;
  const cameraTarget=new THREE.Vector3();
  function say(t){message.textContent=t;message.style.display='block';clearTimeout(say.timer);say.timer=setTimeout(()=>message.style.display='none',3000);}
  function updateHud(){document.getElementById('energy').style.width=energy+'%';document.getElementById('mood').style.width=mood+'%';document.getElementById('hunger').style.width=hunger+'%';document.getElementById('money').textContent=money;}
  function act(){if(player.position.distanceTo(new THREE.Vector3(-5,0,-6.2))<3.2){energy=Math.min(100,energy+18);say('Evdə dincəldin. Enerji +18!');}else if(player.position.distanceTo(new THREE.Vector3(5,0,-11))<3){if(money>=15){money-=15;hunger=Math.min(100,hunger+25);say('Mağazadan yemək aldın. Aclıq azaldı!');}else say('Yemək almaq üçün pulun çatmır.');}else{mood=Math.min(100,mood+5);say('Bir az gəzinti əhvalını yaxşılaşdırdı!');}updateHud();}
  document.getElementById('action').addEventListener('click',act);
  window.addEventListener('keydown',e=>{keys[e.key.toLowerCase()]=true;if(e.key.toLowerCase()==='e')act();});
  window.addEventListener('keyup',e=>keys[e.key.toLowerCase()]=false);
  const joyEl=document.getElementById('joystick'),stick=document.getElementById('stick');let joyPointer=null;
  joyEl.addEventListener('pointerdown',e=>{joyPointer=e.pointerId;joyEl.setPointerCapture(joyPointer);moveJoy(e);});
  joyEl.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)moveJoy(e);});
  function moveJoy(e){const r=joyEl.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2;let dx=e.clientX-cx,dy=e.clientY-cy;const len=Math.hypot(dx,dy),max=34;if(len>max){dx=dx/len*max;dy=dy/len*max;}joy.x=dx/max;joy.y=dy/max;stick.style.transform=`translate(${dx}px,${dy}px)`;}
  function resetJoy(){joyPointer=null;joy.x=joy.y=0;stick.style.transform='translate(0,0)';}
  joyEl.addEventListener('pointerup',resetJoy);joyEl.addEventListener('pointercancel',resetJoy);
  // Drag to rotate camera
  let drag=null;renderer.domElement.addEventListener('pointerdown',e=>{if(e.clientY>innerHeight*.32)drag={x:e.clientX,y:e.clientY};});
  window.addEventListener('pointermove',e=>{if(drag){camYaw-=(e.clientX-drag.x)*.006;camPitch=Math.max(-.05,Math.min(.65,camPitch+(e.clientY-drag.y)*.003));drag={x:e.clientX,y:e.clientY};}});
  window.addEventListener('pointerup',()=>drag=null);
  const clock=new THREE.Clock();let walkTime=0,lastNeed=0;
  function animate(){requestAnimationFrame(animate);const dt=Math.min(clock.getDelta(),.04);
    let forward=(keys.w||keys.arrowup?1:0)-(keys.s||keys.arrowdown?1:0)-joy.y;
    let side=(keys.d||keys.arrowright?1:0)-(keys.a||keys.arrowleft?1:0)+joy.x;
    const len=Math.hypot(forward,side);if(len>.01){forward/=Math.max(1,len);side/=Math.max(1,len);const angle=camYaw;const dx=side*Math.cos(angle)+forward*Math.sin(angle);const dz=side*Math.sin(angle)-forward*Math.cos(angle);player.position.x+=dx*3.1*dt;player.position.z+=dz*3.1*dt;player.position.x=Math.max(-10,Math.min(10,player.position.x));player.position.z=Math.max(-22,Math.min(22,player.position.z));yaw=Math.atan2(dx,dz);player.rotation.y=yaw;walkTime+=dt*9;legL.rotation.x=Math.sin(walkTime)*.55;legR.rotation.x=-Math.sin(walkTime)*.55;armL.rotation.x=-Math.sin(walkTime)*.35;armR.rotation.x=Math.sin(walkTime)*.35;}else{legL.rotation.x=legR.rotation.x=armL.rotation.x=armR.rotation.x=0;}
    lastNeed+=dt;if(lastNeed>18){lastNeed=0;hunger=Math.max(0,hunger-1);energy=Math.max(0,energy-1);updateHud();}
    const target=new THREE.Vector3(player.position.x,1.2,player.position.z);const dist=7;camera.position.set(target.x+Math.sin(camYaw)*dist,target.y+3.2+camPitch*4,target.z+Math.cos(camYaw)*dist);camera.lookAt(target);
    renderer.render(scene,camera);
  }
  updateHud();camera.position.set(0,5,11);camera.lookAt(0,1,4);loading.style.display='none';document.getElementById('hint').textContent=isMobile?'Joystick ilə hərəkət et · Kameranı sürüşdür':'WASD / ox düymələri · E: hərəkətə uyğun fəaliyyət';
  animate();
  window.addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight);});
  if('serviceWorker' in navigator && location.protocol.startsWith('http'))navigator.serviceWorker.register('./sw.js').catch(()=>{});
})();