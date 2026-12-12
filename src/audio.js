export class EngineAudio {
  constructor() { this.enabled=true; this.context=null; this.master=null; this.engine=null; this.filter=null; this.road=null; this.lastGear=0; }
  init() {
    if(this.context) {if(this.context.state==='suspended')this.context.resume().catch(()=>{});return;}
    const AudioContext=window.AudioContext||window.webkitAudioContext;if(!AudioContext)return;
    this.context=new AudioContext();const ctx=this.context;
    this.master=ctx.createGain();this.master.gain.value=this.enabled?.25:0;this.master.connect(ctx.destination);
    this.engine=ctx.createGain();this.engine.gain.value=.08;this.filter=ctx.createBiquadFilter();this.filter.type='lowpass';this.filter.frequency.value=450;this.filter.Q.value=.65;this.engine.connect(this.filter);this.filter.connect(this.master);
    this.oscillators=[];for(const [type,frequency,gain] of [['sawtooth',1,.6],['triangle',2,.28],['sawtooth',.5,.2]]){const oscillator=ctx.createOscillator(),level=ctx.createGain();oscillator.type=type;oscillator.frequency.value=frequency*34;level.gain.value=gain;oscillator.connect(level);level.connect(this.engine);oscillator.start();this.oscillators.push({oscillator,multiplier:frequency});}
    const buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate),data=buffer.getChannelData(0);for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*.5;const noise=ctx.createBufferSource();noise.buffer=buffer;noise.loop=true;const roadFilter=ctx.createBiquadFilter();roadFilter.type='lowpass';roadFilter.frequency.value=240;this.road=ctx.createGain();this.road.gain.value=0;noise.connect(roadFilter);roadFilter.connect(this.road);this.road.connect(this.master);noise.start();
  }
  toggle() {this.enabled=!this.enabled;if(this.master)this.master.gain.setTargetAtTime(this.enabled?.25:0,this.context.currentTime,.1);return this.enabled;}
  update(car) {if(!this.context||!this.engine)return;const t=this.context.currentTime;const rpm=car.engineOn?car.rpm:0;for(const {oscillator,multiplier} of this.oscillators)oscillator.frequency.setTargetAtTime(Math.max(18,rpm/60*2*multiplier),t,.08);this.filter.frequency.setTargetAtTime(280+car.throttle*650+rpm*.08,t,.1);this.engine.gain.setTargetAtTime(car.engineOn?.07+car.throttle*.10:0,t,.12);this.road.gain.setTargetAtTime(Math.min(.14,Math.abs(car.speed)*.003),t,.15);}
  click(kind='shift') {if(!this.context||!this.enabled)return;const ctx=this.context,osc=ctx.createOscillator(),gain=ctx.createGain();osc.type=kind==='warning'?'square':'triangle';osc.frequency.setValueAtTime(kind==='warning'?100:230,ctx.currentTime);osc.frequency.exponentialRampToValueAtTime(kind==='warning'?60:90,ctx.currentTime+.09);gain.gain.setValueAtTime(kind==='warning'?.05:.11,ctx.currentTime);gain.gain.exponentialRampToValueAtTime(.001,ctx.currentTime+.12);osc.connect(gain);gain.connect(this.master);osc.start();osc.stop(ctx.currentTime+.13);}
}
