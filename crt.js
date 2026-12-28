// Project the same rectangular crop of the NTSC signal on every frame.
function tube(canvas,w,h){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false});
 if(!gl){
   const ctx=canvas.getContext('2d',{alpha:false});
   canvas.parentElement.classList.add('flat');
   return pixels=>ctx.putImageData(new ImageData(pixels,w,h),0,0);
 }
 const program=gl.createProgram();
 function shader(type,source){
   const s=gl.createShader(type);
   gl.shaderSource(s,source);gl.compileShader(s);
   if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(s));
   gl.attachShader(program,s);
 }
 shader(gl.VERTEX_SHADER,`
  attribute vec2 position;
  varying vec2 glass;
  void main(){
    gl_Position=vec4(position,0.,1.);
    glass=position*vec2(1.,-1.);
  }`);
 shader(gl.FRAGMENT_SHADER,`
  precision highp float;
  varying vec2 glass;
  uniform sampler2D video;
  uniform vec2 size;
  uniform float lines;
  void main(){
    // Bow each scanline and column to follow the convex glass.
    vec2 q=glass*(1.012+vec2(.044,.050)*glass.yx*glass.yx);
    vec2 d=abs(q)-.91;
    float rim=length(max(d,0.))+min(max(d.x,d.y),0.);
    vec2 uv=q*.5+.5;
    vec2 px=1./size;
    vec2 x=vec2(px.x*1.35,0.),y=vec2(0.,px.y*1.25);
    vec3 beam=texture2D(video,uv).rgb;
    vec3 glow=(texture2D(video,uv+x).rgb+texture2D(video,uv-x).rgb
              +texture2D(video,uv+y).rgb+texture2D(video,uv-y).rgb)*.25;
    vec3 halo=(texture2D(video,uv+2.7*x).rgb+texture2D(video,uv-2.7*x).rgb
              +texture2D(video,uv+2.7*y).rgb+texture2D(video,uv-2.7*y).rgb)*.25;
    vec3 color=beam*1.02+glow*.13+halo*.07;
    // Fade the phosphor pattern out before the raster undersamples it.
    color*=1.-lines*(.10+.115*cos(6.2831853*uv.y*size.y));
    color*=1.+.038*cos(2.0943951*(gl_FragCoord.x+vec3(0.,1.,2.)));
    color*=1.-.115*dot(q,q);
    color*=1.-smoothstep(.062,.096,rim);
    gl_FragColor=vec4(color,1.);
  }`);
 gl.linkProgram(program);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
 gl.useProgram(program);
 const pos=gl.getAttribLocation(program,'position');
 gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
 gl.enableVertexAttribArray(pos);
 gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
 gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
 gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
 gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
 gl.uniform2f(gl.getUniformLocation(program,'size'),w,h);
 const lines=gl.getUniformLocation(program,'lines');
 const draw=()=>gl.drawArrays(gl.TRIANGLES,0,3);
 new ResizeObserver(([entry])=>{
   const {width,height}=entry.contentRect;
   const scale=Math.min(devicePixelRatio,2048/width);
   canvas.width=Math.round(width*scale);canvas.height=Math.round(height*scale);
   gl.viewport(0,0,canvas.width,canvas.height);
   gl.uniform1f(lines,Math.min(1,Math.max(0,canvas.height/h-2)));
   draw();
 }).observe(canvas);
 return pixels=>{
   gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,w,h,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
   draw();
 };
}
