// Tempo and key (0.70, listen.cjs): this hidden page hears one tab through tab audio capture and hands the sound to
// tempo.js. It has no access to anything else; the tab's own audio keeps playing as before.
(()=>{
 // Mono samples of the tab for the given seconds, then the analysis. The video track Chromium needs for capture is
 // stopped at once, so only sound is taken.
 window.prismListen=async seconds=>{const stream=await navigator.mediaDevices.getDisplayMedia({video:true,audio:{suppressLocalAudioPlayback:false,echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
  stream.getVideoTracks().forEach(t=>t.stop());if(!stream.getAudioTracks().length)return {error:'no-audio'};
  const ctx=new AudioContext(),source=ctx.createMediaStreamSource(stream),proc=ctx.createScriptProcessor(4096,2,1),mute=ctx.createGain(),chunks=[];let count=0,loud=0;mute.gain.value=0;
  proc.onaudioprocess=e=>{const a=e.inputBuffer.getChannelData(0),b=e.inputBuffer.numberOfChannels>1?e.inputBuffer.getChannelData(1):a,m=new Float32Array(a.length);for(let i=0;i<a.length;i++){m[i]=(a[i]+b[i])/2;if(Math.abs(m[i])>.002)loud++;}chunks.push(m);count+=m.length;};
  source.connect(proc);proc.connect(mute);mute.connect(ctx.destination);
  await new Promise(resolve=>setTimeout(resolve,Math.max(4,Math.min(30,seconds))*1000));
  proc.disconnect();source.disconnect();stream.getTracks().forEach(t=>t.stop());const rate=ctx.sampleRate;await ctx.close().catch(()=>{});
  if(loud<rate*.5)return {error:'silent'};
  const all=new Float32Array(count);let at=0;for(const c of chunks){all.set(c,at);at+=c.length;}
  const result=window.prismTempo.analyse(all,rate);return result||{error:'silent'};};
})();
