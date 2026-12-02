/* Each challenge is satisfied by an observable state of the lesson model. */
window.ExperimindPlaygrounds = (() => {
  const models = {};
  function register(id, label, min, max, initial, compute, goals, step = 1) {
    models[id] = {label, min, max, initial, compute, goals, step};
  }
  const result = (cells, why, shape = 'flow') => ({cells, why, shape});
  const grid = (n, cols, why) => ({cells:Array.from({length:n}, (_, i)=>i+1), cols, shape:'grid', why});
  const sequence = (id, label, states, reasons, goals) => register(id,label,0,states.length-1,0,
    n=>result(states.slice(0,n+1),reasons[n]),goals);
  sequence('C3-01','Instruction pointer',['Start','Open','Fill','Close'],['An empty bottle is capped.','The opening is clear.','Water can enter the open bottle.','The full bottle is sealed.'],[['Make it ready to fill',1],['Seal the full bottle',3]]);
  register('C3-03','Route choice',0,2,0,n=>result([['Start','East','Wall'],['Start','North','East','East','South','Flag'],['Start','North','East','East','East','West','South','Flag']][n],
    ['Blocked: you cannot enter a wall.','Four moves reach the flag around the wall.','Six moves reach the flag, including a detour.'][n]),[['Reach the flag in four moves',1],['Find a longer valid route',2]]);
  register('C3-04','Final instruction',0,2,0,n=>result(['Start','East',['West','East','Stop'][n]],
    ['Bug: the last step takes you back to the start.','Fixed: the second east step reaches the flag.','Stopping early leaves you one square short.'][n]),[['Fix the wrong turn',1],['Stop one square short',2]]);
  register('C3-05','Flag clicks',0,5,0,n=>grid(1+n*2,11,'Start at square 1. Each flag click advances two squares. Now on square '+(1+n*2)+'.'),[['Move four squares',2],['Move eight squares',4]]);
  register('C3-06','Equal sides',3,10,3,n=>({shape:'polygon',cells:Array.from({length:n},(_,i)=>i+1),why:'Repeat '+n+' strokes and turn '+(360/n).toFixed(1)+'° after each stroke.'}),[['Draw a square',4],['Draw a hexagon',6]]);
  register('C3-07','Register view',0,2,0,n=>{const books=[['Tiger',true],['Cloud',false],['River',true]];
    const visible=n===1?books.slice().sort((a,b)=>a[0].localeCompare(b[0])):books.filter(b=>n!==2||b[1]);
    return result(visible.map(b=>b[0]),['All three books in arrival order.','All three titles are now alphabetical.','Only books available today remain visible.'][n]);},[['Put every title in alphabetical order',1],['Show only available books',2]]);
  register('C4-01','Marks',0,10,0,n=>result([n+' marks','At least 5?',n>=5?'★ Star':'● Dot'],n>=5?'The yes branch runs.':'The else branch runs.'),[['Find the first mark that earns a star',5],['Find the last mark that gives a dot',4]]);
  register('C4-02','Columns per row',1,6,1,n=>grid(3*n,n,'Three rows × '+n+' columns = '+3*n+' placements. The inner loop restarts on each row.'),[['Place nine pieces in three rows',3],['Place fifteen pieces',5]]);
  register('C4-03','Goals scored',0,6,0,n=>result(['Start: 4','Add '+n,'Score: '+(4+n)],'The scorekeeper keeps the original four points and adds each goal.'),[['Make the score six',2],['Make the score nine',5]]);
  register('C4-04','Horizontal position (x)',-3,3,0,n=>({shape:'axis',cells:[n],why:'At ('+n+', 1), the height stays one square above the origin.'}),[['Stand two squares left of the origin',-2],['Stand three squares right',3]]);
  register('C4-05','Number to encode',0,7,0,n=>result([4,2,1].map(w=>w+': '+(n&w?'ON':'off')),'Sum of the illuminated place values = '+n+'.'),[['Make 4 and 1 light together',5],['Light every switch',7]]);
  sequence('C4-06','Sensor program',['Read','Blocked','Turn','Read again','Clear','Move'],['Read the forward sensor.','A wall is in the next cell.','The blocked branch turns the robot.','Check the new direction.','There is no obstacle ahead.','A clear reading allows one forward move.'],[['Reach the blocked branch action',2],['Advance safely',5]]);
  register('C4-07','Animal clue card',0,2,0,n=>result([['Feathers? Yes','Sparrow'],['Feathers? No','Fur? Yes','Cat'],['Feathers? No','Fur? No','Fish']][n],'Trace the answers. Only the final animal satisfies this path in our three-animal collection.'),[['Trace the furry animal',1],['Trace the animal with neither feature',2]]);
  register('C5-01','Two input switches (binary)',0,3,0,n=>{const a=n>>1,b=n&1;return result(['A='+a,'B='+b,'AND '+(a&b),'OR '+(a|b),'NOT A '+(1-a)],'AND needs both. OR needs either. NOT reverses A.');},[['Turn only A on',2],['Make AND output 1',3]]);
  sequence('C5-02','Bubble-sort step',['3  2  1','2  3  1','2  1  3','1  2  3'],['Compare neighbouring bibs from left to right.','3 and 2 swap.','3 and 1 swap. The largest is at the end.','On the next pass, 2 and 1 swap.'],[['Move the largest bib to the end',2],['Finish the sort',3]]);
  sequence('C5-03','Binary search step',['1  3  5  7  9','Middle: 5','Keep 7, 9','Found: 7'],['Find 7 in this sorted row.','5 is smaller than 7.','Discard the middle and everything to its left.','Check the lower middle of the two remaining values. It matches.'],[['Discard the impossible half',2],['Locate the target',3]]);
  register('C5-04','Broadcast channel',0,2,0,n=>result([['Quiet','No listener runs'],['START','Ria + Dev'],['STOP','Dev']][n],'Each sprite responds only to messages with a matching listener.'),[['Start both sprites',1],['Signal Dev alone',2]]);
  register('C5-07','Tank level (%)',0,100,50,n=>result(['Sensor: '+n+'%','Below 30?',n<30?'Pump ON':'Pump OFF'],'The controller starts the pump only below 30%. The reading itself does not move water.'),[['Find the highest level that starts the pump',29],['Test the exact boundary',30]]);
  register('C5-08','Books borrowed',-1,5,1,n=>result(['Count '+n,'0 through 3?',n>=0&&n<=3?'Accept':'Reject'],'A count must be a whole number within the inclusive limits.'),[['Find the highest accepted count',3],['Break the upper limit by one',4]]);
  register('C6-04','Bright cells of four',0,4,0,n=>({cells:Array.from({length:4},(_,i)=>i<n?200:0),cols:2,shape:'pixels',why:'Sum = '+(200*n)+'. Divide by four: mean brightness = '+(50*n)+'.'}),[['Make the mean 100',2],['Make the mean 150',3]]);
  register('C6-05','Neighbours voting (k)',1,3,1,n=>{const votes=['Red','Blue','Blue'].slice(0,n);return result(votes,'Nearest first: '+votes.join(', ')+'. Result: '+['Red','Tie','Blue'][n-1]+'.');},[['Make the vote tie',2],['Make blue win',3]]);
  register('C6-06','Grey level',0,255,0,n=>({shape:'pixels',cols:3,cells:[0,128,255,n,n,n],why:'Top: reference values. Bottom: your pixels all have brightness '+n+' out of 255.'}),[['Match the middle reference',128],['Match white',255]]);
  register('C7-02','Copies of test photos in training',0,4,0,n=>result(['4 test photos',n+' leaked',(4-n)+' independent'],'Only '+(4-n)+' test photos lack a duplicate in training. Duplicate leakage can inflate the reported score.'),[['Leave exactly one independent case',3],['Expose the entire test set to training',4]]);
  register('C7-03','Right-hand pixel',0,255,100,n=>({shape:'pixels',cols:2,cells:[100,n],why:'Right minus left = '+n+' − 100 = '+(n-100)+'. Zero means no horizontal brightness change here.'}),[['Create a rising edge of +100',200],['Create a falling edge of −100',0]]);
  register('C7-05','Trend direction and strength',-2,2,0,n=>{
    const x=[-2,-1,0,1,2], variation=[1,-1,0,-1,1];
    const y=x.map((value,i)=>value*n+variation[i]);
    // Both axes are centered on zero for this five-point example.
    const squares=values=>values.reduce((sum,value)=>sum+value*value,0);
    const r=x.reduce((sum,value,i)=>sum+value*y[i],0)/Math.sqrt(squares(x)*squares(y));
    const trend=n===0?'There is no straight-line trend.':n>0?'The points tend to rise from left to right.':'The points tend to fall from left to right.';
    return {shape:'plot',cells:y,why:'Linear correlation: '+r.toFixed(2)+'. '+trend+' A trend does not prove cause and effect.'};
  },[['Create the strongest positive trend',2],['Create a negative trend at −1',-1]]);
  register('C7-06','Group B correct (out of 5)',0,5,0,n=>result(['A: 9/10','B: '+n+'/5','Gap: '+Math.abs(90-20*n)+' pp'],'A scores 90%. B scores '+20*n+'%. Subtract the two rates to find the gap in percentage points.'),[['Reproduce a 30-percentage-point gap with B behind',3],['Make B outperform A',5]]);
  register('C7-07','Weight',-2,4,0,(weight,input)=>{
    const score=input*weight+1;
    return result(['Input '+input,'× '+weight+' then + 1','Score '+score,score>=5?'ON':'OFF'],
      input+' × '+weight+' + 1 = '+score+'. The neuron switches on at a score of five or higher.');
  },[['With input 2, find the smallest weight that switches it on',2],['With input 2, make a score of −3',-2]]);
  register('C7-08','Soil moisture (%)',0,100,50,n=>result([n+'% moisture','No rain',n<35?'Pump ON':'Pump OFF'],'On this dry day, water only when soil moisture falls below 35%.'),[['Find the highest moisture that still waters',34],['Test the first moisture value that stops watering',35]]);
  register('C8-03','Seed length (mm)',10,30,10,n=>result([n+' mm','Subtract 10','Divide by 20',String((n-10)/20)],'The training minimum is 10 mm and maximum is 30 mm. Use this same scale for every seed.'),[['Place the seed halfway along the scale',20],['Place it at three quarters',25]]);
  register('C8-04','Network input',-3,5,0,n=>result(['Input '+n,'ReLU '+Math.max(0,n),'Output '+(2*Math.max(0,n)+1)],'Hidden = max(0, input). Output = 2 × hidden + 1.'),[['Produce output seven',3],['Trace the input −2 through ReLU',-2]]);
  register('C8-05','False alerts',0,6,0,falsePositives=>{
    const truePositives=3, falseNegatives=3, trueNegatives=6-falsePositives;
    const precision=truePositives/(truePositives+falsePositives);
    const recall=truePositives/(truePositives+falseNegatives);
    const f1=2*precision*recall/(precision+recall);
    const percent=value=>Math.round(value*100)+'%';
    return result(['Found: '+truePositives,'Missed: '+falseNegatives,'False: '+falsePositives,'Cleared: '+trueNegatives,
      'Precision '+percent(precision),'Recall '+percent(recall),'F1 '+percent(f1)],
      'Precision asks how many alerts were right. Recall asks how many real matches were found. F1 combines both and drops when either is low.');
  },[['Make precision equal recall',3],['Make precision 75%',1]]);
  register('C8-07','River level',0,100,50,n=>result(['Level '+n,'At least 80?',n>=80?'Review alert':'Monitor'],'A valid reading at or above 80 triggers review in this classroom model.'),[['Find the first warning level',80],['Find the last level below warning',79]]);
  const decks = {};
  function deck(id, prompt, labels, cards) { decks[id] = {prompt, labels, cards}; }
  deck('C3-02','Which detail belongs on this plan?',['Door width','Turn direction','Paint colour'],[
    ['Guide a new pupil to the library',1,'A route needs directions.'],['Move a wide table into the library',0,'Compare the opening with the table.']]);
  deck('C4-08','Choose a safe next step',['Ask permission','Hide private detail','Ask a trusted adult'],[
    ['A drawing shows your phone number',1,'You can share the artwork without the number.'],['A friend appears in the class photo',0,'People should have a say in sharing their image.']]);
  deck('C5-05','What made the decision?',['Fixed rule','Learned model','Person'],[
    ['School lights go off at exactly 6 pm',0,'A written schedule sets the time.'],['A sorter fitted to labelled photos predicts mango',1,'Its mapping comes from examples.']]);
  deck('C6-01','Identify the decision maker',['Fixed rule','Learned model','Person'],[
    ['A timer rings after ten minutes',0,'A timer uses a programmed duration.'],['A reader recognises digits after fitting to handwriting samples',1,'The digit reader learned from examples.']]);
  deck('C6-02','Route the input to a suitable tool',['Table analysis','Vision','Language'],[
    ['Find the boundary of a leaf in a photograph',1,'Order and brightness of image pixels give clues.'],['Find requests in written notes',2,'Look for meaning in the words.']]);
  deck('C6-03','Repair the register',['Mark missing','Convert units','Remove duplicate'],[
    ['An absent reading is recorded as zero height',0,'Zero invents a measurement.'],['Two height columns use cm and m',1,'Bring them onto one scale before comparing.']]);
  deck('C6-08','Choose a safeguard',['Collect less','Compare group errors','Offer review'],[
    ['A quiz app requests an unused home address',0,'An unnecessary field increases exposure.'],['The reader was tested in just one class',1,'Measure how other classes fare too.']]);
  deck('C7-01','Choose the learning task',['Category','Number','Unlabelled groups'],[
    ['Estimate the finish time of a race',1,'Regression returns a number.'],['Group similar runners without named teams',2,'Clustering finds groups without team labels.']]);
  deck('C8-01','Place the finding on the scoping canvas',['Who','What','Where','Why'],[
    ['Students need enough time to finish their lunch',3,'More time to eat is a reason to solve the problem.'],['The queue starts at the canteen counter',2,'This identifies the setting.']]);
  deck('C8-02','Choose the reliability check',['Check source','Check units','Check timestamp'],[
    ['A reading says 45 with no scale',1,'A number needs a unit to represent an amount.'],['A water-use figure came from a forwarded message',0,'Trace its origin before relying on it.']]);
  deck('C8-08','Route the evidence',['Check the source','Record false alert','Request human review'],[
    ['A verified genuine video is labelled fake',1,'Record a false positive and investigate the error.'],['Two detectors disagree over a pupil’s video',2,'A person must weigh the evidence before taking action.']]);

  const el = (tag, text, cls) => {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (cls) node.className = cls;
    return node;
  };
  function button(parent, text, action) {
    const node = el('button', text, 'sim-MiniBtn');
    node.type = 'button'; node.onclick = action; parent.append(node); return node;
  }
  function diagram(host, state) {
    const svg = document.createElementNS('http://www.w3.org/2000/svg','svg');
    const {cells,shape} = state;
    const cols = state.cols || Math.min(3,cells.length);
    const height = shape==='polygon'||shape==='plot'||shape==='axis'?100:Math.ceil(cells.length/cols)*42;
    svg.setAttribute('viewBox','0 0 360 '+height);
    svg.setAttribute('aria-hidden','true');
    function draw(name,attrs,text) {
      const item=document.createElementNS(svg.namespaceURI,name);
      Object.entries(attrs).forEach(([k,v])=>item.setAttribute(k,v));
      if(text!==undefined)item.textContent=text;
      svg.append(item);
    }
    if(shape==='axis'||shape==='plot') {
      draw('path',{d:'M12 50H348 M180 4V96',stroke:'#536679'});
      if(shape==='axis') draw('circle',{cx:180+cells[0]*45,cy:40,r:7,fill:'#075e8c'});
      else cells.forEach((v,i)=>draw('circle',{cx:50+i*65,cy:50-v*8,r:5,fill:'#075e8c'}));
    } else if(shape==='polygon') {
      draw('polygon',{points:cells.map((_,i)=>{const a=i*2*Math.PI/cells.length;return (180+44*Math.cos(a))+','+(50+44*Math.sin(a));}).join(' '),fill:'#cbf5e7',stroke:'#086d58','stroke-width':3});
    } else {
      cells.forEach((value,i)=>{
        const width=360/cols,x=i%cols*width,y=Math.floor(i/cols)*42;
        const fill=shape==='pixels'?'rgb('+[value,value,value].join(',')+')':i===cells.length-1?'#bcf1db':'#e2effb';
        draw('rect',{x:x+2,y:y+2,width:width-4,height:38,rx:5,fill,stroke:'#778d9b'});
        draw('text',{x:x+width/2,y:y+26,'text-anchor':'middle','font-size':String(value).length>13?10:14,fill:shape==='pixels'&&value<130?'white':'#132436'},value);
      });
    }
    host.replaceChildren(svg);
  }
  function pixelPad(host) {
    const pad=el('section'), brush=el('input'), label=el('label','Paint brightness '), level=el('output','128');
    const tiles=el('div',undefined,'pixel-pad'), readout=el('p');
    const samples=Array(9).fill(0);let filter='raw';
    Object.assign(brush,{type:'range',min:0,max:255,value:128});
    brush.oninput=()=>level.textContent=brush.value;
    label.append(level,brush);
    pad.append(el('h4','Paint a nine-pixel image'),label,tiles);
    function render(){
      const values=samples.map((v,i)=>filter==='threshold'?(v>=128?255:0):filter==='edge'?(i%3?Math.abs(v-samples[i-1]):0):v);
      values.forEach((v,i)=>{const b=tiles.children[i];b.textContent=v;
        b.style.backgroundColor='rgb('+v+' '+v+' '+v+')';b.style.color=v<125?'white':'black';
        b.setAttribute('aria-label','Pixel '+(i+1)+', original '+samples[i]+', displayed '+v);
      });
      readout.textContent=filter==='raw'?'Numbers show the original brightness.':filter==='edge'?'Each cell shows the absolute difference from its left neighbour. The first column is set to zero.':'A value of 128 or more turns white. Lower values turn black.';
    }
    samples.forEach((_,i)=>button(tiles,'0',()=>{samples[i]=Number(brush.value);render();}));
    const modes=el('div',undefined,'micro-controls');
    for(const [key,name] of [['raw','Original'],['threshold','Threshold'],['edge','Horizontal edges']]){
      button(modes,name,()=>{filter=key;render();});
    }
    pad.append(modes,readout);host.append(pad);render();
  }
  function mount(host,lesson) {
    const id=lesson.id, model=models[id], cards=decks[id];
    const language=['C3-08','C6-07','C7-04'].includes(id);
    const train=['C5-06','C8-06'].includes(id);
    if(!model&&!cards&&!language&&!train) return false;
    host.className='micro-lab sim-Card';
    const challengeRow=el('div',undefined,'micro-controls'), controls=el('div',undefined,'micro-controls');
    const stage=el('div',undefined,'micro-stage'), info=el('p'), praise=el('p');
    praise.setAttribute('role','status');
    host.append(el('h4',cards?cards.prompt:language?'Word detective':train?'Train a leaf sorter':model.label),challengeRow,controls,stage,info,praise);
    const neuron=id==='C7-07';
    let challenge=-1, value=model?.initial??0, selected=-1, points=[], phrase='', neuronInput=2;
    let timer;
    const completed=new Set();
    const goals=model?model.goals:cards?cards.cards.map(([label,target])=>[label,target]):language?(
      id==='C6-07'?[['Make the word score positive',1],['Make the word score negative',-1]]:
      id==='C7-04'?[['Extract a school day','day'],['Extract a subject','subject']]:
      [['Ask for the bell','bell'],['Ask for the time','time']]):
      [['Teach the sorter to predict narrow','Narrow'],['Teach it to predict broad','Broad']];
    const goalButtons=goals.map(([label],i)=>button(challengeRow,'Try This! '+label,()=>{
      clearInterval(timer);challenge=i; value=model?.initial??0; selected=-1; points=[]; phrase=''; neuronInput=2;
      goalButtons.forEach((b,j)=>b.setAttribute('aria-pressed',String(i===j)));
      praise.textContent='Change the input and watch the result.';
      build(); update(false);
    }));
    function update(interacted) {
      let state,answer;
      if(model){ state=model.compute(value,neuronInput);answer=neuron&&neuronInput!==2?null:value; }
      else if(cards){
        const card=cards.cards[Math.max(0,challenge)];
        const right=selected===card[1];
        state=result(selected<0?['Evidence','Choose a category']:[ 'Evidence',cards.labels[selected],right?'Fits':'Try again'],selected<0?card[0]:card[0]+'. '+(right?card[2]:'Think about what this particular case needs.'));
        answer=selected;
      }else if(language){
        const words=phrase.toLowerCase().match(/[a-z0-9]+/g)||[];
        const has=w=>words.includes(w);
        if(id==='C6-07'){
          const score=words.reduce((s,w)=>s+(w==='happy'?1:w==='sad'?-1:0),0);
          state=result(words.map(w=>w+(w==='happy'?' +1':w==='sad'?' −1':'')),'Word score: '+score+'. Only happy and sad carry weight here.');answer=Math.sign(score);
        }else{
          const lex=id==='C3-08'?{bell:['bell'],time:['time']}:{subject:['maths','science','english'],day:['monday','tuesday','wednesday','thursday','friday','saturday','sunday'],grade:['class','grade']};
          const tags=words.map((w,i)=>Object.keys(lex).find(k=>lex[k].includes(w)&&(k!=='grade'||/^\d+$/.test(words[i+1]||''))));
          tags.forEach((tag,i)=>{if(tag==='grade')tags[i+1]='grade';});
          const matched=tags.filter(Boolean).length;
          state=result(words.map((w,i)=>tags[i]?tags[i]+': '+w:w),'Matched '+matched+' of '+words.length+' tokens. Match coverage is '+Math.round(100*matched/Math.max(1,words.length))+'%, not a probability.');
          state.coverage=matched/Math.max(1,words.length);answer=tags.includes(goals[challenge]?.[1])?goals[challenge][1]:'';
        }
        if(!words.length)state.cells=['Type words to begin'];
      }else{
        const ordered=points.slice().sort((a,b)=>Math.abs(a.width-4)-Math.abs(b.width-4));
        answer=ordered[0]?.label;
        state=result(points.length?points.map(p=>p.width+' cm: '+p.label):['No training samples'],'Test leaf width: 4 cm. '+(answer?'Closest example is '+ordered[0].width+' cm, so predict '+answer+'. Equal distances use the first example.':'Add a labelled measurement to make a prediction.'));
      }
      diagram(stage,state);info.textContent=state.why;
      if(state.coverage!==undefined){const bar=el('progress');bar.max=1;bar.value=state.coverage;bar.setAttribute('aria-label','Matched token fraction');info.append(' ',bar);}
      if(model){controls.querySelector('input').value=value;controls.querySelector('output').textContent=value;}
      if(neuron){
        controls.querySelector('#neuron-input').value=neuronInput;
        controls.querySelector('#neuron-input-value').textContent=neuronInput;
      }
      if(interacted&&challenge>=0&&goals[challenge][1]===answer){
        completed.add(challenge); praise.textContent='Sparky says: You did it! '+state.why;
        goalButtons[challenge].dataset.complete='true';
        if(completed.size===goals.length)window.dispatchEvent(new CustomEvent('sim-complete',{detail:id}));
      } else if(interacted) praise.textContent=challenge>=0?'Keep exploring: '+goals[challenge][0]:'Choose a Try This! challenge or keep exploring.';
    }
    function build(){
      controls.replaceChildren();
      if(model){
        const field=el('input'), label=el('label',model.label+' '), output=el('output');
        Object.assign(field,{type:'range',min:model.min,max:model.max,step:model.step,value});
        label.append(output,field); controls.append(label);
        field.oninput=()=>{clearInterval(timer);value=Number(field.value);update(true);};
        if(neuron){
          const input=el('input'), inputLabel=el('label','Input '), inputValue=el('output');
          Object.assign(input,{type:'range',min:0,max:4,step:1,id:'neuron-input'});
          inputValue.id='neuron-input-value';
          inputLabel.append(inputValue,input);
          controls.append(inputLabel);
          input.oninput=()=>{clearInterval(timer);neuronInput=Number(input.value);update(true);};
        }
        button(controls,'Step',()=>{clearInterval(timer);value=Math.min(model.max,value+model.step);update(true);});
        if(model.max-model.min<=12)button(controls,'Run',()=>{
          clearInterval(timer); if(value>=model.max)value=model.min;
          timer=setInterval(()=>{
            if(!host.isConnected){clearInterval(timer);return;}
            value=Math.min(model.max,value+model.step);update(true);
            if(value===model.max)clearInterval(timer);
          },380);
        });
        button(controls,'Reset',()=>{clearInterval(timer);value=model.initial;neuronInput=2;update(false);praise.textContent='Back at the starting state.';});
      }else if(cards){cards.labels.forEach((l,i)=>button(controls,l,()=>{selected=i;update(true);}));}
      else if(language){const input=el('input'), label=el('label',id==='C6-07'?'Try “happy” and “sad”':id==='C7-04'?'Try “class 7 science on Monday”':'Try “bell please” or “what time”');
        input.maxLength=100;input.type='text';label.append(input);controls.append(label);
        input.oninput=()=>{phrase=input.value;update(true);};
      }else{const width=el('input'),label=el('label','Training leaf width (cm) ');Object.assign(width,{type:'number',min:1,max:10,value:3});label.append(width);controls.append(label);
        ['Narrow','Broad'].forEach(name=>button(controls,'Add '+name,()=>{if(width.reportValidity()&&width.value&&points.length<12){points.push({width:Number(width.value),label:name});update(true);}}));
        button(controls,'Remove last',()=>{points.pop();update(true);});
      }
    }
    build(); update(false);
    if(['C6-04','C6-06','C7-03'].includes(id))pixelPad(host);
    return true;
  }
  return {mount};
})();
