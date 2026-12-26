'use strict';
// Dragging an edge (the sidebar, a side panel, the split divider). Pages are native views above this window; when one
// is hidden for the drag, the window can lose hold of the pointer in the middle of it, and the release then never
// reached the edge: it stayed stuck to the pointer until the edge was clicked again. So the drag listens on the whole
// window, takes the pointer back when it is lost, and ends on the release or, if that never arrives (over a page,
// outside the window), as soon as the pointer moves with no button down. One such move alone is not believed: hiding a
// view makes one up. move({clientX,clientY}) runs at most once per frame.
(()=>{
 function edgeDrag(edge,{start,move,end}){
  let pointer=null,frame=0,last=null,idle=0;
  const run=()=>{frame=0;const at=last;last=null;if(at)move(at);};
  const hold=()=>{try{edge.setPointerCapture(pointer);}catch{}};
  function onMove(event){if(event.pointerId!==pointer)return;if(!(event.buttons&1)){if(++idle>1)finish();return;}
   idle=0;last={clientX:event.clientX,clientY:event.clientY};if(!frame)frame=requestAnimationFrame(run);}
  const onUp=event=>{if(event.pointerId===pointer&&event.button===0)finish();},onLost=()=>{if(pointer!==null&&!idle)hold();};
  const listen=(on)=>{for(const [name,run]of [['pointermove',onMove],['pointerup',onUp],['pointercancel',finish]])window[on?'addEventListener':'removeEventListener'](name,run,true);};
  function finish(){if(pointer===null)return;const id=pointer;pointer=null;listen(false);cancelAnimationFrame(frame);run();edge.dataset.rest='';try{edge.releasePointerCapture(id);}catch{}end();}
  // A mouse drag never focuses the edge: its focus ring (for the keyboard) would stay as two lines after the drag.
  edge.addEventListener('mousedown',event=>event.preventDefault());
  // Once the page is back over the edge, the window may not hear the pointer leave; the hover line waits for a new visit.
  for(const name of ['pointerenter','pointerleave'])edge.addEventListener(name,()=>{delete edge.dataset.rest;});
  edge.addEventListener('pointerdown',event=>{if(event.button!==0)return;finish();edge.blur();delete edge.dataset.rest;pointer=event.pointerId;idle=0;last=null;hold();listen(true);start(event);});
  edge.addEventListener('lostpointercapture',onLost);
  return {get active(){return pointer!==null;},finish};}
 window.edgeDrag=edgeDrag;
})();
