import { spawn } from "node:child_process";
import { mkdtemp, rm, mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
const origin = new URL(process.argv[2]).origin;
const profile = await mkdtemp(join(tmpdir(), "experimind-browser-"));
const edge = spawn(process.env.EDGE_PATH || "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
  ["--headless", "--disable-gpu", "--no-first-run", "--disable-background-networking",
   "--remote-debugging-pipe", "--user-data-dir=" + profile], {stdio:["ignore","ignore","ignore","pipe","pipe"]});
let buffer = "", id = 0;
const pending = new Map(), errors = [], outbound = new Set();
edge.stdio[4].setEncoding("utf8").on("data", chunk => {
  buffer += chunk;
  let end;
  while ((end = buffer.indexOf("\0")) >= 0) {
    const msg = JSON.parse(buffer.slice(0, end));
    buffer = buffer.slice(end+1);
    pending.get(msg.id)?.(msg);
    if (msg.method === "Runtime.consoleAPICalled" && msg.params.type==="error") errors.push(JSON.stringify(msg.params.args));
    if (msg.method === "Runtime.exceptionThrown") errors.push(msg.params.exceptionDetails.exception?.description);
    if (msg.method === "Network.responseReceived" && msg.params.response.status >= 400) errors.push(msg.params.response.status+" "+msg.params.response.url);
    if (msg.method === "Network.requestWillBeSent") {
      const url = msg.params.request.url;
      if (/^https?:/.test(url) && new URL(url).origin !== origin) outbound.add(url);
    }
  }
});
function send(method, params = {}, sessionId) {
  const number = ++id;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => { pending.delete(number); reject(Error(method+" timed out")); }, 10000);
    pending.set(number, msg => {
      clearTimeout(timer); pending.delete(number);
      msg.error ? reject(Error(JSON.stringify(msg.error))) : resolve(msg.result);
    });
    edge.stdio[3].write(JSON.stringify({id:number,method,params,sessionId})+"\0");
  });
}
async function checkLesson(id) {
  const row = window.EXPERIMIND_CURRICULUM.lessons.find(r=>r.id===id);
  window.ExperimindApp.navigate("grade",row.gradeId);
  const link = document.querySelector('[data-nav="lesson"][data-param="'+id+'"]');
  if (!link) return false;
  link.click();
  if (/\*\*|ENG-02|Ask toddlers/i.test(document.querySelector("#exp-main-view").innerText)) throw Error("Student copy "+id);
  const visible = step => !document.querySelector('#lesson-panel-'+step).hidden;
  if (!visible(0) || visible(1) || visible(2) || document.querySelector('#lesson-sim-mount').childElementCount) throw Error('Initial lesson step '+id);
  if (!document.querySelector(".study-card")?.innerText.includes(row.study.example)) throw Error("Missing worked example "+id);
  const guide = [...document.querySelectorAll("details")].find(item =>
    item.querySelector("summary")?.textContent === "Teacher discussion guide");
  if (!guide || guide.open || !guide.querySelector("p")?.textContent.trim()) throw Error("Missing teacher guide "+id);
  guide.querySelector("summary").click();
  if (!guide.open) throw Error("Teacher guide did not open "+id);
  document.querySelector('#lesson-panel-0 [data-open-step="1"]').click();
  if (visible(0) || !visible(1) || visible(2) || !document.querySelector('#lesson-sim-mount').childElementCount) throw Error('Open lab '+id);
  if (!document.querySelector(".lab-review")?.innerText.includes("Discuss your evidence")) throw Error("Missing lab discussion "+id);
  for(let n=0;n<100 && !document.querySelector("[data-q-idx]");n++) await new Promise(r=>setTimeout(r,20));
  if (/^C[3-8]-/.test(id)) {
    const lab=document.querySelector('.micro-lab');
    const steps=document.querySelectorAll('[data-lesson-step]');
    if(!lab || steps.length!==3)throw Error('Missing lesson controls '+id);
    const [challenges, controls]=lab.querySelectorAll('.micro-controls');
    if(challenges.children.length!==2)throw Error('Missing challenges '+id);
    for(const goal of challenges.children){
      goal.click();
      const input=controls.querySelector('input');
      if(input?.type==='range'){
        for(let n=+input.min;n<=+input.max && !goal.dataset.complete;n+=+input.step){
          input.value=n;input.dispatchEvent(new Event('input'));
        }
      }else if(input?.type==='text'){
        for(const word of ['bell','time','happy','sad','Monday','science']){
          input.value=word;input.dispatchEvent(new Event('input'));if(goal.dataset.complete)break;
        }
      }else for(const b of controls.querySelectorAll('button')){
        if(input?.type==='number' && b.textContent.startsWith('Add'))controls.querySelector('button:last-child').click();
        b.click();if(goal.dataset.complete)break;
      }
      if(!goal.dataset.complete || !lab.querySelector('[role=status]').textContent.includes('You did it'))throw Error('Unreachable challenge '+id+' '+goal.textContent);
    }
    const pad=lab.querySelector('.pixel-pad');
    if(pad){
      const brush=pad.parentNode.querySelector('input');
      brush.value=180;brush.dispatchEvent(new Event('input'));pad.children[1].click();
      if(pad.children[1].textContent!=='180')throw Error('Paint failed '+id);
      const modes=pad.parentNode.querySelector('.micro-controls');
      modes.children[1].click();
      if(pad.children[1].textContent!=='255')throw Error('Threshold failed '+id);
      modes.children[2].click();
      if(pad.children[1].textContent!=='180'||pad.children[2].textContent!=='180')throw Error('Edge filter failed '+id);
    }
    document.querySelector('#lesson-panel-1 [data-open-step="2"]').click();
    for(const choices of document.querySelectorAll('.senior-options')){
      const rects=Array.from(choices.children,b=>b.getBoundingClientRect());
      if(rects.length!==3||rects.some(r=>Math.abs(r.top-rects[0].top)>1||r.width<100))throw Error('Quiz alignment '+id);
    }
    if(document.documentElement.scrollWidth>innerWidth)throw Error('Overflow '+id);
  } else document.querySelector('#lesson-panel-1 [data-open-step="2"]').click();
  if (visible(0) || visible(1) || !visible(2) || document.activeElement.id!=='lesson-heading-2') throw Error('Open quiz '+id);
  for (const [i,q] of row.quiz.entries()) {
    if(/^C[3-8]-/.test(id)) for(const [j,expected] of q.feedback.entries()){
      document.querySelector('[data-q-idx="'+i+'"][data-o-idx="'+j+'"]').click();
      if(!document.querySelector('[data-q-idx="'+i+'"]').parentElement.nextElementSibling.textContent.includes(expected))
        throw Error('Choice feedback '+id+' '+i+' '+j);
    }
    document.querySelector('[data-q-idx="'+i+'"][data-o-idx="'+q.correctIndex+'"]').click();
  }
  if (!document.querySelector("#lesson-quiz-mount .sim-Banner--success")) return false;
  document.querySelector('#lesson-panel-2 [data-open-step="1"]').click();
  document.querySelector('[data-nav="game"][data-param="'+id+'"]').click();
  if (!document.querySelector('#fullscreen-sim-mount')?.childElementCount) return false;
  document.querySelector('[data-nav="lesson"][data-param="'+id+'"]').click();
  return visible(1) && document.querySelector('#lesson-sim-mount').childElementCount>0;
}
try {
  const {targetId} = await send("Target.createTarget", {url:"about:blank"});
  const {sessionId} = await send("Target.attachToTarget", {targetId,flatten:true});
  const command = (method, params) => send(method,params,sessionId);
  for (const domain of ["Runtime","Network","Page"]) await command(domain+".enable");
  await command("Page.navigate",{url:origin});
  async function evaluate(expression) {
    const r = await command("Runtime.evaluate",{expression,awaitPromise:true,returnByValue:true});
    if (r.exceptionDetails) throw Error(r.exceptionDetails.exception?.description);
    return r.result.value;
  }
  for (let i=0;i<100 && !await evaluate("!!window.ExperimindApp && document.readyState==='complete'");i++)
    await new Promise(resolve=>setTimeout(resolve,100));
  await command("Emulation.setDeviceMetricsOverride",{width:1265,height:712,deviceScaleFactor:1,mobile:false});
  const bookLinks=await evaluate("("+function(){
    const nav=window.ExperimindApp.navigate;
    nav("books");
    const ids=[...document.querySelectorAll("[data-select-book]")].map(b=>b.dataset.selectBook);
    let links=0;
    for(const id of ids){
      const open=()=>{nav("books");document.querySelector('[data-select-book="'+id+'"]').click()};
      open();
      const selector='#exp-main-view [data-nav="lesson"]';
      const targets=[...document.querySelectorAll(selector)].map(b=>b.dataset.param);
      for(const target of targets){
        open();document.querySelector(selector+'[data-param="'+target+'"]').click();
        if(!location.hash.includes(target)||!document.querySelector("#lesson-sim-mount"))throw Error("Book target "+target);
        links++;
      }
    }
    return links;
  }+")()");
  if(!bookLinks)throw Error("No book links");
  console.log("Verified book chapter links",bookLinks);
  async function defects() {
    const nav=window.ExperimindApp.navigate, $=s=>document.querySelector(s), all=s=>[...document.querySelectorAll(s)];
    function assert(ok,msg){if(!ok)throw Error(msg)}
    const main=()=>$("#exp-main-view").innerText;
    nav("home");
    const tops=all("[data-top-route]").map(b=>b.getBoundingClientRect().top);
    assert(Math.max(...tops)-Math.min(...tops)<2 && all('.class-tile').length===10 && !$('.lesson-link'),"Home class directory");
    assert(all(".course-stage").map(stage=>stage.querySelectorAll(".class-tile").length).join(",")==="2,2,3,3","Curriculum stage membership");
    const brightness=$("#pixel-level");
    brightness.value="64";brightness.dispatchEvent(new Event("input"));
    assert($("#pixel-value").value==="64 / 255" && getComputedStyle($(".pixel-preview .lit")).backgroundColor==="rgb(64, 64, 64)","Pixel brightness demonstration");
    $(".feature-open").click();
    assert(/pixel/i.test(main()) && !$(".feature-open"),"Featured pixel lesson navigation");
    nav("home");
    const search=$("#lesson-search");
    search.value='C7-04';search.dispatchEvent(new Event('input'));
    assert(all('.lesson-link').length===1 && $('.lesson-link').dataset.param==='C7-04','Search lesson ID');
    search.value='zzzzzzzz';search.dispatchEvent(new Event('input'));
    assert($('#catalog-count').textContent.includes('No lessons found'),'Search empty state');
    $('#browse-all').click();assert(all('.class-tile').length===10,'Return to classes');
    $('#browse-all').click();assert(all('.lesson-link').length===80,'All lessons catalog');
    nav('lesson','invalid');assert(main().includes('Lesson not found'),'Invalid lesson');
    nav('resources');assert(all('#exp-main-view [data-nav]').length===4,'Resources hub');
    nav("lesson","C7-04"); $('[data-lesson-step="1"]').click(); assert(main().includes("0 / 3"),"Counter");
    $("#nlp-custom-input").value="When is the Class 7 Science exam on Friday?"; $("#nlp-run-custom").click();
    const intent=$(".sim-NlpResultRow strong").innerText;
    for(const term of ["EXAM_SCHEDULE_QUERY","grade: Class 7","subject: Science","day: Friday"])assert(intent.includes(term),intent);
    nav("vision","Class 5"); const snap=$("#emoji-match-btn"); snap.click();
    assert(snap.disabled && main().includes("Score: 0 Matches"),"Camera-off scoring");
    nav("vision","Class 6");
    assert(all("[data-percent]").length===3 && all("[data-percent]").every(p=>p.textContent==="0%") && all("[data-tm-cmd]").every(b=>b.textContent.includes("(0)")),"Trainer defaults");
    const pause=()=>new Promise(r=>setTimeout(r,25));
    const until=async predicate=>{for(let i=0;i<65;i++){if(predicate())return;await pause();}throw Error("Frame did not settle")};
    async function upload(color,pattern=true) {
      const c=document.createElement("canvas");c.width=c.height=32;
      const ctx=c.getContext("2d");ctx.fillStyle=color;ctx.fillRect(0,0,32,32);
      if(pattern){ctx.fillStyle="black";ctx.fillRect(0,0,8,32);}
      const blob=await new Promise(r=>c.toBlob(r));const dt=new DataTransfer();
      dt.items.add(new File([blob],"sample.png",{type:"image/png"}));
      const field=$("#sample-photo");field.files=dt.files;field.dispatchEvent(new Event("change"));
      await until(()=>!field.isConnected);
    }
    await upload("#000",false);assert($("[data-tm-cmd]").disabled,"Blank frame enabled training");
    for(const [color,key] of [["red","LEFT"],["blue","RIGHT"]]){
      await upload(color); await until(()=>!$("[data-tm-cmd]").disabled);
      $('[data-tm-cmd="'+key+'"]').click();
      await until(()=>$('[data-percent="'+key+'"]').textContent==="100%");
    }
    await upload("red"); await until(()=>$('[data-percent="LEFT"]').textContent==="100%");
    nav("vision","Class 5");
    await upload("#444");await until(()=>!$("#calibrate").disabled);$("#calibrate").click();
    await upload("#eee");await until(()=>!$("#calibrate").disabled);$("#calibrate").click();
    await upload("#ddd");await until(()=>!$("#emoji-match-btn").disabled);$("#emoji-match-btn").click();
    assert(main().includes("Score: 1 Matches"),"Calibrated emoji score");
    for(let i=0;i<5;i++) {
      nav("external"); const buttons=all(".exp-ExtCard [data-nav]"); assert(buttons.length===5,"Tools missing"); all("[data-tool]")[i].click(); assert(buttons[i].getBoundingClientRect().width>0,"Hidden tool"); buttons[i].click();
      if(i===4){for(let n=0;n<50&&!$("iframe")?.contentDocument?.querySelector("button");n++)await new Promise(r=>setTimeout(r,20));assert($("iframe")?.contentDocument?.querySelector("button"),"Ocean tool");}
      else assert(i===2 ? $("[data-tm-cmd]") : $("#fullscreen-sim-mount button, #fullscreen-sim-mount canvas"),"Tool "+i);
    }
    nav("lesson","LKG-01");
    const wait=async fn=>{for(let i=0;i<100;i++){if(await fn())return; await new Promise(r=>setTimeout(r,20))}throw Error("Progress timed out")};
    nav("progress");
    function addBench(name){
      $("#learner-add input").value=name;
      $("#learner-add").requestSubmit();
    }
    addBench("Bench 1");
    const bench=$("#learner-switch").value;
    assert(bench,"Bench profile missing");
    nav("lesson","C7-07");
    await wait(()=>$("[data-q-idx]"));
    const neuron=window.EXPERIMIND_CURRICULUM.lessons.find(row=>row.id==="C7-07");
    $(".lesson-coach").open=true;
    $('[data-coach="hint"]').click();
    await wait(()=>$("#coach-response").textContent.includes(neuron.study.hint));
    $('[data-lesson-step="1"]').click();
    $("#neuron-input").value=4;
    $("#neuron-input").dispatchEvent(new Event("input"));
    assert($(".micro-lab").innerText.includes("4 × 0 + 1 = 1"),"Neuron input did not change score");
    $('[data-lesson-step="2"]').click();
    const choice=neuron.quiz[0].correctIndex;
    $('[data-q-idx="0"][data-o-idx="'+choice+'"]').click();
    assert(document.activeElement.dataset.oIdx===String(choice),"Answer lost keyboard focus");
    await wait(async()=>{
      const response=await fetch("/api/v1/progress/report?learner="+bench);
      return (await response.json())["C7-07"]?.correct===1;
    });
    nav("progress");
    await wait(()=>$(".report-table").textContent.includes("1 / 3 correct"));
    addBench("Bench 2");
    await wait(()=>$("#report-status").textContent.includes("0 lessons started"));
    assert(!$(".report-table").textContent.includes("1 / 3 correct"),"Bench progress leaked across profiles");
    $("#learner-switch").value="";
    $("#learner-switch").dispatchEvent(new Event("change"));
    nav("lesson","LKG-01");
    $('[data-lesson-step="2"]').click();
    await wait(()=>$("[data-q-idx]"));
    const q=window.EXPERIMIND_CURRICULUM.lessons[0].quiz[0];
    for(const choice of [(q.correctIndex+1)%q.options.length,q.correctIndex]){
      $('[data-q-idx="0"][data-o-idx="'+choice+'"]').click();
      assert($(".quiz-feedback").textContent.length>15,"Missing feedback");
      await wait(async()=>{const r=await fetch("/api/v1/progress?lesson=LKG-01");return (await r.json()).answers["0"]?.choice===choice});
    }
    return {intent,heroHeight:document.querySelector("h1")?.offsetHeight,feedback:$(".quiz-feedback").textContent};
  }
  const proof=await evaluate("("+defects+")()");
  await command("Page.reload");
  let restored=false;
  for(let n=0;n<80;n++){if(await evaluate("document.querySelector('.quiz-feedback')?.textContent")===proof.feedback){restored=true;break;}await new Promise(r=>setTimeout(r,100));}
  if(!restored)throw Error("Quiz feedback lost after reload");
  console.log(JSON.stringify({intent:proof.intent,quizReload:restored,offlineTools:5,trainerSamples:0,cameraOffScore:0}));
  for (const [width,height] of [[1280,720],[1366,768]]) {
    await command("Emulation.setDeviceMetricsOverride",{width,height,deviceScaleFactor:1,mobile:false});
    for(const route of ["home","lesson","external","videos","books","vision"]){
      await evaluate("window.ExperimindApp.navigate("+JSON.stringify(route)+", 'C1-02')");
      await new Promise(r=>setTimeout(r,120));
      const issue=await evaluate("("+function(route){
        const q=s=>document.querySelector(s);
        const tops=Array.from(document.querySelectorAll("[data-top-route]"),b=>b.getBoundingClientRect().top);
        const middle=el=>{const r=el.getBoundingClientRect();return r.top+r.height/2};
        if(Math.abs(middle(q(".exp-NavMenu"))-middle(q("#zoom-level-label")))>3 || Math.max(...tops)-Math.min(...tops)>2 || Number(document.body.style.zoom)!==1)return "navbar or zoom";
        if(document.documentElement.scrollWidth>innerWidth)return "horizontal overflow";
        if(route==="videos" && (!q("#vmode-animated.sim-TabBtn--active") || q("iframe")))return "offline video";
        if(route==="lesson"){
          q('[data-lesson-step="1"]').click();
          if(!q(".hardware-map")?.textContent.includes("⌨️ Keyboard"))return "keyboard diagram";
          q('[data-part="2"]').dispatchEvent(new KeyboardEvent("keydown",{key:"Enter",bubbles:true}));
          if(document.querySelectorAll(".hardware-map .lit").length!==2)return "signal";
          q(".hardware-map").scrollIntoView({block:"center"});
        }
        return "";
      }+")("+JSON.stringify(route)+")");
      if(issue)throw Error(width+" "+route+" "+issue);
      if(process.env.LAB_SCREENSHOTS){
        await mkdir(process.env.LAB_SCREENSHOTS,{recursive:true});
        const shot=await command("Page.captureScreenshot",{format:"png"});
        await writeFile(join(process.env.LAB_SCREENSHOTS,width+"-"+route+".png"),Buffer.from(shot.data,"base64"));
      }
    }
    await evaluate("window.ExperimindApp.navigate('lesson','LKG-01')");
    await command("Page.reload");
    let feedback;
    for(let i=0;i<60;i++){feedback=await evaluate("document.querySelector('.quiz-feedback')?.textContent");if(feedback===proof.feedback)break;await new Promise(r=>setTimeout(r,60));}
    if(feedback!==proof.feedback)throw Error(width+" saved feedback");
    const seniors=await evaluate("window.EXPERIMIND_CURRICULUM.lessons.filter(r=>/^C[3-8]-/.test(r.id)).map(r=>r.id)");
    if(seniors.length!==48)throw Error('Missing senior lessons');
    for(const id of seniors)if(!await evaluate("("+checkLesson+")("+JSON.stringify(id)+")"))throw Error("Lesson failed: "+width+" "+id);
    console.log(width+"x"+height+" verified 48 senior lessons, 96 challenges and 144 quiz answers");
    console.log(width+"x"+height+" verified six screens, diagram and saved feedback");
  }
  const ids = await evaluate("window.EXPERIMIND_CURRICULUM.lessons.map(row=>row.id)");
  for (const id of ids.filter(id=>!/^C[3-8]-/.test(id)))
    if (!await evaluate("("+checkLesson+")("+JSON.stringify(id)+")")) throw Error("Lesson failed: "+id);
  for (const route of ["home","simulators","external","videos","books","vision"])
    if (!await evaluate("(window.ExperimindApp.navigate("+JSON.stringify(route)+"),document.querySelector('#exp-main-view').innerText.trim().length>20)"))
      throw Error("Empty "+route);
  await command("Emulation.setDeviceMetricsOverride",{width:390,height:844,deviceScaleFactor:1,mobile:true});
  const mobileIssue=await evaluate("("+async function(){
    const nav=window.ExperimindApp.navigate;
    const overflow=()=>document.documentElement.scrollWidth>innerWidth;
    for(const route of ["home","resources","progress"]){
      nav(route);
      if(overflow())return route;
    }
    nav("home");
    if(![...document.querySelectorAll(".class-tile span")].every(tile=>tile.textContent==="8 lessons"))
      return "class tile labels";
    nav("lesson","C8-05");
    for(const step of document.querySelectorAll("[data-lesson-step]")){
      step.click();
      if(overflow())return "lesson step "+step.dataset.lessonStep;
    }
    for(let n=0;n<100 && !document.querySelector("[data-q-idx]");n++) {
      await new Promise(resolve=>setTimeout(resolve,20));
    }
    const answers=[...document.querySelectorAll('[data-q-idx="0"]')];
    if(overflow())return "quiz overflow";
    if(answers.length!==3||new Set(answers.map(el=>el.offsetTop)).size!==3)return "quiz columns";
    return "";
  }+")()");
  if(mobileIssue)throw Error("390px layout: "+mobileIssue);
  if(process.env.LAB_SCREENSHOTS){
    const shot=await command("Page.captureScreenshot",{format:"png"});
    await writeFile(join(process.env.LAB_SCREENSHOTS,"390-quiz.png"),Buffer.from(shot.data,"base64"));
  }
  console.log("390px verified class selection, resources, progress, lesson steps and quiz rows");
  if(errors.length || outbound.size) throw Error(JSON.stringify({errors,outbound:[...outbound]}));
  console.log(JSON.stringify({lessons:ids.length,quizAnswers:ids.length*3,routes:6,externalRequests:outbound.size}));
} finally {
  edge.kill();
  await new Promise(r=>edge.once("exit",r));
  await rm(profile,{recursive:true,force:true,maxRetries:6,retryDelay:500}).catch(()=>{});
}
