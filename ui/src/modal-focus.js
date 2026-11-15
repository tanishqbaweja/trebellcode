import { useEffect } from "react";

// What the app's own modals (an app's request, an agent's question, Snooze, the palette, setup) share for the keyboard. One copy here
// instead of one in each modal's chunk (B11's lazy chunks); each modal's behavior is as it was.

// Modal focus: Tab and Shift+Tab stay inside the modal, so keyboard users cannot reach (and activate) controls behind the backdrop.
// Focus that sits inside another open modal is left alone, the questions the app asks in its own <dialog> (Rename, Link pull request)
// among them.
export function trapModalTab(node,event){
  if(event.key!=="Tab"||event.defaultPrevented)return;
  const current=document.activeElement,owner=current?.closest?.('[aria-modal="true"],dialog[open]');
  if(owner&&owner!==node)return;
  const items=[...node.querySelectorAll("button,input,select,textarea,a[href],[tabindex]")].filter(item=>item.tabIndex>=0&&!item.disabled&&item.getClientRects().length);
  if(!items.length){event.preventDefault();node.focus();return}
  const first=items[0],last=items[items.length-1];
  if(!node.contains(current)||current===node){event.preventDefault();(event.shiftKey?last:first).focus()}
  else if(event.shiftKey&&current===first){event.preventDefault();last.focus()}
  else if(!event.shiftKey&&current===last){event.preventDefault();first.focus()}
}

// Moves focus into the modal when it opens (unless focusOnOpen is false) and keeps Tab inside it while it is active.
export function useModalFocus(ref,active,focusOnOpen=true){
  useEffect(()=>{
    const node=ref.current;if(!active||!node)return;
    if(focusOnOpen&&!node.contains(document.activeElement))node.focus({preventScroll:true});
    const onKey=event=>trapModalTab(node,event);
    document.addEventListener("keydown",onKey,true);
    return()=>document.removeEventListener("keydown",onKey,true);
  },[ref,active,focusOnOpen]);
}

// Escape answers the modal as its cancel does (cancelRef), with the keyboard in it or on the page behind it, but not in another open
// modal (the app's own <dialog> questions keep their Escape). Only a press of its own counts, so the next request, which comes up in
// its place, waits for the person: a held key's repeats, a press within the double-click time (500 ms) of the Escape before it, and
// one within that time of this modal coming up answer nothing. escapes holds the time of the last Escape; each kind of modal keeps its
// own. The Escape it takes goes no further, as the palette's and the menus' do: a shortcut bound to Escape does not run too once the
// last request is answered.
export function useEscapeToCancel(ref,active,cancelRef,escapes){
  useEffect(()=>{
    const node=ref.current;if(!active||!node)return;
    const shownAt=performance.now();
    const onKey=event=>{
      if(event.key!=="Escape"||event.defaultPrevented)return;
      const owner=document.activeElement?.closest?.('[aria-modal="true"],dialog[open]');
      if(owner&&owner!==node)return;
      event.preventDefault();event.stopPropagation();
      const again=event.repeat||event.timeStamp-escapes.last<500||event.timeStamp-shownAt<500;escapes.last=event.timeStamp;
      if(!again)cancelRef.current?.(event);
    };
    document.addEventListener("keydown",onKey,true);
    return()=>document.removeEventListener("keydown",onKey,true);
  },[ref,active,cancelRef,escapes]);
}
