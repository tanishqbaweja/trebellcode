// PERF-P2: the commits counted through React's development hook, which React looks for as it loads.
export function countCommits(){
  const counts=window.__tbCommits={count:0};
  window.__REACT_DEVTOOLS_GLOBAL_HOOK__={renderers:new Map(),supportsFiber:true,isDisabled:false,checkDCE(){},inject(renderer){const id=this.renderers.size+1;this.renderers.set(id,renderer);return id},onScheduleFiberRoot(){},onCommitFiberRoot(){counts.count+=1},onCommitFiberUnmount(){},onPostCommitFiberRoot(){}};
}

// The HTML of the reply's text with the blocks' states left out: the open tail reads finished once the reply has ended, by design.
export const withoutStates=html=>html.replace(/ data-tb-state="(open|finished)"/g,"");

// PERF-P7: every text node added to the conversation, from before the page's scripts run.
export function watchTextNodes(){
  const seen=window.__tbTextNodes=[];
  const inConversation=node=>Boolean((node.nodeType===Node.ELEMENT_NODE?node:node.parentElement)?.closest?.('[data-tb="conv"]'));
  const add=(node,inside)=>{
    if(node.nodeType===Node.TEXT_NODE){if(inside||inConversation(node))seen.push(node.textContent);return}
    if(node.nodeType!==Node.ELEMENT_NODE)return;
    // The added node can be an ancestor of the whole conversation, not just a child inside it.
    const walker=document.createTreeWalker(node,NodeFilter.SHOW_TEXT);
    for(let found=walker.nextNode();found;found=walker.nextNode())if(inside||inConversation(found))seen.push(found.textContent);
  };
  new MutationObserver(records=>{
    for(const record of records){
      const inside=inConversation(record.target);
      if(record.type==="characterData"&&inside)seen.push(record.oldValue,record.target.textContent);
      for(const node of record.addedNodes)add(node,inside);
    }
  }).observe(document,{subtree:true,childList:true,characterData:true,characterDataOldValue:true});
}
