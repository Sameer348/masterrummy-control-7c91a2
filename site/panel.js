'use strict';
const $=id=>document.getElementById(id);
const api='https://api.github.com';
const repo='/repos/Sameer348/masterrummy-control-7c91a2';
let token='',mode=null,pending=false;
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms));
function message(s){$('message').textContent=s;}
function render(){
  $('current').textContent=mode||'Unavailable';
  $('live').textContent=mode?'Published':'Unavailable';
  for(const [id,name] of [['notes','Notes'],['rummy','MasterRummy']]){
    const selected=mode===name;
    $(id).classList.toggle('selected',selected);
    $(id).setAttribute('aria-pressed',String(selected));
    $(id).disabled=!token||pending||!mode||selected;
    $(id+'-badge').textContent=selected?'Current mode':pending?'Please wait':'Select mode';
  }
}
async function published(){
  const r=await fetch('./availability.json?t='+Date.now(),{cache:'no-store'});
  if(!r.ok)throw Error('Published status could not be loaded.');
  const data=await r.json();
  if(typeof data.masterRummyEnabled!=='boolean')throw Error('Invalid published status.');
  return data.masterRummyEnabled?'MasterRummy':'Notes';
}
async function gh(path,options={}){
  const r=await fetch(api+path,{...options,headers:{Accept:'application/vnd.github+json',Authorization:'Bearer '+token,'X-GitHub-Api-Version':'2022-11-28',...(options.headers||{})}});
  if(!r.ok){
    if(r.status===401)throw Error('GitHub token is invalid or expired.');
    if(r.status===403||r.status===404)throw Error('Check repository access and Actions write permission.');
    throw Error('GitHub request failed ('+r.status+').');
  }
  return r;
}
$('auth-form').addEventListener('submit',async e=>{
  e.preventDefault();token=$('token').value.trim();$('token').value='';
  if(!token)return;
  try{
    const user=await (await gh('/user')).json();
    await gh(repo);
    $('account').textContent='Connected as '+user.login;
    $('connected').hidden=false;$('auth-details').hidden=true;
    message('Connected. Choose a mode to publish.');
  }catch(e){token='';message(e.message);}
  render();
});
$('disconnect').addEventListener('click',()=>{
  if(pending)return;
  token='';$('connected').hidden=true;$('auth-details').hidden=false;$('auth-details').open=false;
  message('Disconnected from GitHub.');render();
});
async function selectMode(target){
  if(!token||pending||!mode||mode===target)return;
  pending=true;$('disconnect').disabled=true;render();message('Sending mode change to GitHub…');
  try{
    await gh(repo+'/actions/workflows/control.yml/dispatches',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({ref:'main',inputs:{mode:target}})});
    message('Publishing '+target+'. This may take a minute.');
    let confirmed=false;
    for(let i=0;i<45;i++){
      await pause(5000);
      try{const value=await published();mode=value;render();if(value===target){confirmed=true;break;}}catch(e){}
    }
    message(confirmed?target+' is now published.':'Change was requested. Check GitHub Actions if the published mode has not updated.');
  }catch(e){message(e.message);}
  finally{pending=false;$('disconnect').disabled=false;render();}
}
$('notes').addEventListener('click',()=>selectMode('Notes'));
$('rummy').addEventListener('click',()=>selectMode('MasterRummy'));
(async()=>{try{mode=await published();message('Connect GitHub to change the mode.');}catch(e){message(e.message);}render();})();
