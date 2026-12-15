/* =====================================================
   NEXORA — BLACK LUXURY 3D CUBE
   Lightweight canvas renderer; no external libraries.
   27 glossy/matte black cubelets, soft studio rim lighting,
   slow rotation and subtle pointer response.
===================================================== */
(function () {
  "use strict";

  function initNexora3D() {
    var canvas = document.getElementById("nx3d");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    var coarsePointer = window.matchMedia("(pointer: coarse)").matches;
    var width = 0, height = 0, pixelRatio = 1;
    var pointerX = 0, pointerY = 0;
    var animationId = null, paused = false;
    var lastTime = 0;

    var cubelets = [];
    var faces = [
      { normal:[ 0, 0, 1], corners:[[-.5,-.5,.5],[.5,-.5,.5],[.5,.5,.5],[-.5,.5,.5]], tone:1.00 },
      { normal:[ 1, 0, 0], corners:[[.5,-.5,.5],[.5,-.5,-.5],[.5,.5,-.5],[.5,.5,.5]], tone:.62 },
      { normal:[ 0,-1, 0], corners:[[-.5,-.5,-.5],[.5,-.5,-.5],[.5,-.5,.5],[-.5,-.5,.5]], tone:.82 },
      { normal:[-1, 0, 0], corners:[[-.5,-.5,-.5],[-.5,-.5,.5],[-.5,.5,.5],[-.5,.5,-.5]], tone:.38 },
      { normal:[ 0, 1, 0], corners:[[-.5,.5,.5],[.5,.5,.5],[.5,.5,-.5],[-.5,.5,-.5]], tone:.27 },
      { normal:[ 0, 0,-1], corners:[[-.5,-.5,-.5],[-.5,.5,-.5],[.5,.5,-.5],[.5,-.5,-.5]], tone:.20 }
    ];

    function buildCube() {
      cubelets = [];
      for (var x=-1; x<=1; x++) {
        for (var y=-1; y<=1; y++) {
          for (var z=-1; z<=1; z++) {
            cubelets.push({
              x:x * 1.015, y:y * 1.015, z:z * 1.015,
              size: .91,
              finish: ((x * 7 + y * 11 + z * 13 + 80) % 5 === 0) ? "gloss" : "matte"
            });
          }
        }
      }
    }

    function rotate(p, ax, ay) {
      var cy=Math.cos(ay), sy=Math.sin(ay), cx=Math.cos(ax), sx=Math.sin(ax);
      var x=p[0]*cy-p[2]*sy;
      var z=p[0]*sy+p[2]*cy;
      var y=p[1]*cx-z*sx;
      z=p[1]*sx+z*cx;
      return [x,y,z];
    }

    function project(p, cx, cy, scale) {
      var perspective=3.9/(3.9-p[2]*.20);
      return {x:cx+p[0]*scale*perspective,y:cy+p[1]*scale*perspective,z:p[2]};
    }

    function polygon(points, fill, stroke, lineWidth) {
      ctx.beginPath();
      ctx.moveTo(points[0].x,points[0].y);
      for(var i=1;i<points.length;i++) ctx.lineTo(points[i].x,points[i].y);
      ctx.closePath();
      ctx.fillStyle=fill;
      ctx.fill();
      if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=lineWidth||.8;ctx.stroke();}
    }

    function render(time) {
      if (!width || !height) return;
      ctx.clearRect(0,0,width,height);

      var mobile=width<650;
      var centerX=mobile ? width*.5 : width*.735;
      var centerY=height*.49;
      var scale=mobile ? Math.min(width*.18,height*.12) : Math.min(width*.105,height*.18);
      scale=Math.max(38,scale);

      var auto=time*.00020;
      var ay=auto+pointerX*.20;
      var ax=-.28+Math.sin(time*.00017)*.045+pointerY*.13;

      // Restrained studio halo and floor shadow.
      var halo=ctx.createRadialGradient(centerX,centerY,scale*.15,centerX,centerY,scale*2.35);
      halo.addColorStop(0,"rgba(255,255,255,.105)");
      halo.addColorStop(.42,"rgba(190,195,205,.035)");
      halo.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=halo;
      ctx.fillRect(centerX-scale*2.5,centerY-scale*2.5,scale*5,scale*5);

      var shadow=ctx.createRadialGradient(centerX+scale*.12,centerY+scale*1.35,scale*.08,centerX,centerY+scale*1.35,scale*1.9);
      shadow.addColorStop(0,"rgba(0,0,0,.8)");
      shadow.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=shadow;
      ctx.fillRect(centerX-scale*2,centerY+scale*.65,scale*4,scale*1.5);

      var drawFaces=[];
      cubelets.forEach(function(cube){
        var half=cube.size*.5;
        var center=rotate([cube.x,cube.y,cube.z],ax,ay);
        faces.forEach(function(face){
          var normal=rotate(face.normal,ax,ay);
          if(normal[2] < -.12) return;
          var pts=face.corners.map(function(v){
            var local=rotate([v[0]*cube.size,v[1]*cube.size,v[2]*cube.size],ax,ay);
            return project([local[0]+cube.x*Math.cos(ay)-cube.z*Math.sin(ay),
              local[1]+cube.y,local[2]+cube.x*Math.sin(ay)+cube.z*Math.cos(ay)],centerX,centerY,scale);
          });
          var depth=pts.reduce(function(sum,p){return sum+p.z;},0)/pts.length;
          var light=Math.max(0,normal[0]*-.42+normal[1]*-.58+normal[2]*.70);
          drawFaces.push({points:pts,depth:depth,light:light,tone:face.tone,finish:cube.finish,normal:normal});
        });
      });

      drawFaces.sort(function(a,b){return a.depth-b.depth;});
      drawFaces.forEach(function(face){
        var lit=face.light;
        var base=face.finish==="gloss" ? 7 : 3;
        var value=Math.round(base+lit*face.tone*30);
        var alpha=.72+lit*.25;
        var grad=ctx.createLinearGradient(
          face.points[0].x,face.points[0].y,face.points[2].x,face.points[2].y
        );
        grad.addColorStop(0,"rgba("+value+","+value+","+value+","+alpha+")");
        grad.addColorStop(.48,"rgba("+Math.max(2,value-5)+","+Math.max(2,value-5)+","+Math.max(2,value-5)+",.98)");
        grad.addColorStop(1,"rgba(1,1,2,.98)");
        var edgeAlpha=.055+lit*.20;
        polygon(face.points,grad,"rgba(225,230,238,"+edgeAlpha+")",face.finish==="gloss"?1.05:.7);

        // A small controlled studio glint on selected glossy faces.
        if(face.finish==="gloss" && lit>.35){
          ctx.beginPath();
          ctx.moveTo(face.points[0].x,face.points[0].y);
          ctx.lineTo(face.points[1].x,face.points[1].y);
          ctx.strokeStyle="rgba(255,255,255,"+(.05+lit*.13)+")";
          ctx.lineWidth=1.1;
          ctx.stroke();
        }
      });

      // Fine outer silhouette glint.
      ctx.save();
      ctx.globalCompositeOperation="screen";
      ctx.beginPath();
      var outline=[
        [-1.52,-1.52,1.52],[1.52,-1.52,1.52],[1.52,1.52,1.52],
        [1.52,1.52,-1.52],[1.52,-1.52,-1.52],[-1.52,-1.52,-1.52],
        [-1.52,1.52,-1.52],[-1.52,1.52,1.52]
      ].map(function(p){return project(rotate(p,ax,ay),centerX,centerY,scale);});
      outline.forEach(function(p,i){if(i===0)ctx.moveTo(p.x,p.y);else ctx.lineTo(p.x,p.y);});
      ctx.closePath();
      ctx.strokeStyle="rgba(235,239,245,.13)";
      ctx.lineWidth=1;
      ctx.stroke();
      ctx.restore();
    }

    function resize(){
      var rect=canvas.getBoundingClientRect();
      width=Math.max(1,rect.width);height=Math.max(1,rect.height);
      pixelRatio=Math.min(window.devicePixelRatio||1,1.6);
      canvas.width=Math.round(width*pixelRatio);
      canvas.height=Math.round(height*pixelRatio);
      ctx.setTransform(pixelRatio,0,0,pixelRatio,0,0);
      render(lastTime);
    }

    function frame(now){
      animationId=null;
      if(paused||document.hidden)return;
      lastTime=now;
      render(now);
      if(!reducedMotion)animationId=requestAnimationFrame(frame);
    }
    function start(){
      if(animationId!==null)return;
      if(reducedMotion){render(lastTime);return;}
      animationId=requestAnimationFrame(frame);
    }
    function stop(){
      if(animationId!==null){cancelAnimationFrame(animationId);animationId=null;}
    }

    canvas.addEventListener("pointermove",function(event){
      if(coarsePointer)return;
      var rect=canvas.getBoundingClientRect();
      pointerX=((event.clientX-rect.left)/rect.width-.5)*2;
      pointerY=((event.clientY-rect.top)/rect.height-.5)*2;
      if(reducedMotion)render(lastTime);
    },{passive:true});
    canvas.addEventListener("pointerleave",function(){pointerX=0;pointerY=0;});

    // Keep the existing subtle hover tilt on service and portfolio cards.
    if(!reducedMotion&&!coarsePointer){
      document.addEventListener("pointermove",function(event){
        var card=event.target.closest&&event.target.closest(".p-card,.service-card");
        if(!card)return;
        var rect=card.getBoundingClientRect();
        var x=(event.clientX-rect.left)/rect.width-.5;
        var y=(event.clientY-rect.top)/rect.height-.5;
        card.style.transform="perspective(1000px) rotateY("+(x*2).toFixed(2)+"deg) rotateX("+(-y*2).toFixed(2)+"deg) translateY(-2px)";
      },{passive:true});
      document.addEventListener("pointerout",function(event){
        var card=event.target.closest&&event.target.closest(".p-card,.service-card");
        if(card&&event.relatedTarget&&!card.contains(event.relatedTarget))card.style.transform="";
      });
    }

    document.addEventListener("visibilitychange",function(){
      paused=document.hidden;
      if(paused)stop();else start();
    });
    window.addEventListener("resize",resize,{passive:true});
    buildCube();
    resize();
    start();
    console.info("[NEXORA 3D] Black luxury cube active.");
  }

  if(document.readyState==="loading"){
    document.addEventListener("DOMContentLoaded",initNexora3D,{once:true});
  }else{initNexora3D();}
})();