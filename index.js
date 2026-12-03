require('dotenv').config();
const fs = require('node:fs');
const path = require('node:path');
const {
 Client, GatewayIntentBits, Partials, Events, REST, Routes, SlashCommandBuilder,
 PermissionFlagsBits, EmbedBuilder, ActionRowBuilder, StringSelectMenuBuilder,
 ButtonBuilder, ButtonStyle, ModalBuilder, TextInputBuilder, TextInputStyle,
 ChannelType, AttachmentBuilder
} = require('discord.js');

const { DISCORD_TOKEN, CLIENT_ID, GUILD_ID, DATA_DIR='./data' } = process.env;
if (!DISCORD_TOKEN || !CLIENT_ID || !GUILD_ID) { console.error('Missing DISCORD_TOKEN, CLIENT_ID, or GUILD_ID.'); process.exit(1); }
const ID = {
 application:'1577186399860301867', applicationResults:'1577190856165826732', promotions:'1577208872064516216', infractions:'1577208757035729028',
 commandLogs:'1577150068950048850', infractionLogs:'1577150953675563088', ticketLogs:'1577219639518437496', shiftLogs:'1577454339314688190',
 member:'1577187265623625799', permanentMember:'1577391320731746395', ghost:'1577654066777956683', oldJoin:'1577176856954802206', support:'1577180137534001334', lowRankTeam:'1577236811284086879', middleRankTeam:'1577236887700111470', soldatTeam:'1577165169405198337', tagTeam:'1578137925819048037', gardeTeam:'1578137667869216910', suspended:'1578147413124849815', management:'1577179619470221413', terminated:'1577220807560659045', managementExtra:'1577229245325770824'
};
const RANKS = [
 ['Recrue','1577142872233484448'], ['Associé','1577247105246953482'], ['Livreur','1577164645616058369'],
 ['Junior Soldat','1577647046356369449'], ['Soldat','1578137832231272468'], ['Senior Soldat','1577647011371556975'],
 ['Junior Tueur à Gages','1577646990156898435'], ['Tueur à Gages','1577166145876664340'], ['Senior Tueur à Gages','1577646999572979793'],
 ['Junior Garde du Corps','1577646835118637058'], ['Garde du Corps','1577165287072202864'], ['Senior Garde du Corps','1577646916043411636'], ['Head of Garde du Corps','1578137418500931744'],
 ['Lieutenant','1577176861858078782'], ['Caporegime','1577167112118739054'], ['Conseiller','1577166578200477696']
];
const rankIds = RANKS.map(x=>x[1]);
const dbDir=path.resolve(DATA_DIR); fs.mkdirSync(dbDir,{recursive:true}); const dbFile=path.join(dbDir,'bot-data.json');
function load(){try{return JSON.parse(fs.readFileSync(dbFile,'utf8'));}catch{return {activity:{},applications:[],tickets:{},ticketCounter:0,infractions:[],deployments:{},shifts:{},shiftSessions:[],waves:{}};}}
let db=load(); db.activity??={}; db.applications??=[]; db.tickets??={}; db.infractions??=[]; db.ticketCounter??=0; db.deployments??={}; db.shifts??={}; db.shiftSessions??=[]; db.waves??={};
function save(){fs.writeFileSync(dbFile,JSON.stringify(db,null,2));}
const GOLD=0xD4AF37;
const ASSET_DIR=path.join(__dirname,'assets');
const GENERAL_BANNER='la-couronne-general.webp';
const APPLICATION_BANNER='la-couronne-applications.png';
function embed(title,desc){return new EmbedBuilder().setColor(GOLD).setAuthor({name:'LA COURONNE • FAMILY ABOVE ALL'}).setTitle(title).setDescription(desc).setFooter({text:'La Couronne | Official Discord'}).setTimestamp();}
function brandedImage(e,filename=GENERAL_BANNER){e.setImage(`attachment://${filename}`);return {embeds:[e],files:[new AttachmentBuilder(path.join(ASSET_DIR,filename),{name:filename})]};}
function applicationImage(e){e.setImage(`attachment://${APPLICATION_BANNER}`);return {embeds:[e],files:[new AttachmentBuilder(path.join(ASSET_DIR,APPLICATION_BANNER),{name:APPLICATION_BANNER})]};}
function deploymentEmbed(d){
 const e=embed('La Couronne Deployment',d.description||'A La Couronne deployment is being organized. Click Attend if you plan to participate.');
 e.addFields({name:'Deployment Host',value:`<@${d.hostId}>`,inline:true},{name:'Deployment Co-Host',value:d.coHostId?`<@${d.coHostId}>`:'None',inline:true},{name:'Deployment Type',value:d.type,inline:true},{name:'Status',value:d.status==='Live'?'🟢 In Progress':d.status==='Ended'?'🔴 Ended':'🟡 Sign-ups Open',inline:false},{name:'Attendance',value:`${d.attendees.length} attending`,inline:false});
 if(d.bannerUrl)e.setImage(d.bannerUrl);
 if(d.status==='Ended')e.setFooter({text:`La Couronne | Deployment ended • ${d.attendees.length} attended`});
 return e;
}
function deploymentButtons(d,disabled=false){
 const ended=d.status==='Ended',open=d.status==='Open';
 return [new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId(`deployment_attend:${d.id}`).setLabel('Attend').setEmoji('✅').setStyle(ButtonStyle.Success).setDisabled(disabled||!open),
  new ButtonBuilder().setCustomId(`deployment_attendees:${d.id}`).setLabel(`${d.attendees.length} Attending`).setStyle(ButtonStyle.Secondary),
  new ButtonBuilder().setCustomId(`deployment_start:${d.id}`).setLabel('Start Deployment').setEmoji('🚀').setStyle(ButtonStyle.Primary).setDisabled(disabled||!open),
  new ButtonBuilder().setCustomId(`deployment_end:${d.id}`).setLabel('End').setEmoji('🛑').setStyle(ButtonStyle.Danger).setDisabled(disabled||ended)
 )];
}
async function startDeployment(guild,id,startedBy){
 const d=db.deployments[guild.id];
 if(!d||d.id!==id||d.status!=='Open')throw new Error('This deployment is no longer open for sign-ups.');
 d.status='Live';d.startedAt=new Date().toISOString();d.startedBy=startedBy;save();
 const ch=await channel(d.channelId);
 if(ch?.isTextBased()&&d.attendees.length){
  const chunks=[];let current=[];
  for(const uid of d.attendees){const candidate=[...current,uid];if(candidate.map(x=>`<@${x}>`).join(' ').length>1700&&current.length){chunks.push(current);current=[uid];}else current=candidate;}
  if(current.length)chunks.push(current);
  for(const ids of chunks)await ch.send({content:`🚀 **La Couronne deployment is starting!** ${ids.map(x=>`<@${x}>`).join(' ')}`,allowedMentions:{users:ids}});
 } else if(ch?.isTextBased()) await ch.send({embeds:[embed('Deployment Started','The deployment is now starting. No members had clicked Attend.')]});
 const msg=ch?.isTextBased()?await ch.messages.fetch(d.messageId).catch(()=>null):null;
 if(msg)await msg.edit({embeds:[deploymentEmbed(d)],components:deploymentButtons(d)});
 return d;
}
async function finishDeployment(guild,id,endedBy){
 const d=db.deployments[guild.id];
 if(!d||d.id!==id||!['Open','Live'].includes(d.status))throw new Error('There is no matching active deployment.');
 d.status='Ended';d.endedAt=new Date().toISOString();d.endedBy=endedBy;save();
 const ch=await channel(d.channelId);const msg=ch?.isTextBased()?await ch.messages.fetch(d.messageId).catch(()=>null):null;
 if(msg)await msg.edit({embeds:[deploymentEmbed(d)],components:deploymentButtons(d,true)});
 return d;
}
function hasRole(i,id){return Boolean(i.member?.roles?.cache?.has(id));}
function isManagement(i){return hasRole(i,ID.management)||i.memberPermissions?.has(PermissionFlagsBits.Administrator);}
function canReview(i){return isManagement(i)||hasRole(i,ID.support);}
function canManageTicket(i){return isManagement(i)||hasRole(i,ID.support);}
async function channel(id){return id?client.channels.fetch(id).catch(()=>null):null;}
async function log(text,extra={}){const ch=await channel(ID.commandLogs); if(ch?.isTextBased()) await ch.send({embeds:[embed('Command Activity',text)],...extra}).catch(()=>{});}
async function sendTo(id,payload){const ch=await channel(id);if(ch?.isTextBased()) await ch.send(payload).catch(()=>{});}
async function applyRank(member,newId){
 const idx=rankIds.indexOf(newId);
 if(idx<0) throw new Error('The selected rank ID is not configured.');
 await member.guild.roles.fetch();
 const desiredIds=[newId];
 if(idx<=2) desiredIds.push(ID.lowRankTeam);
 else if(idx<=5) desiredIds.push(ID.soldatTeam);
 else if(idx<=8) desiredIds.push(ID.tagTeam);
 else if(idx<=12) desiredIds.push(ID.gardeTeam);
 else desiredIds.push(ID.support);
 if(idx===15) desiredIds.push(ID.management,ID.managementExtra);
 const teamIds=[ID.lowRankTeam,ID.middleRankTeam,ID.soldatTeam,ID.tagTeam,ID.gardeTeam];
 const managedIds=[...new Set([...rankIds,...teamIds,ID.support,ID.management,ID.managementExtra])];
 const removeIds=managedIds.filter(id=>member.roles.cache.has(id)&&!desiredIds.includes(id));
 const addIds=desiredIds.filter(id=>!member.roles.cache.has(id));
 for(const id of [...new Set([...removeIds,...addIds])]){
  const role=member.guild.roles.cache.get(id);
  if(!role) throw new Error(`Configured role ${id} was not found in this server.`);
  if(!role.editable) throw new Error(`I cannot manage the role \"${role.name}\" (${id}). Move the bot's highest role above it and grant Manage Roles.`);
 }
 if(removeIds.length) await member.roles.remove(removeIds,'La Couronne rank/team update');
 if(addIds.length) await member.roles.add(addIds,'La Couronne rank/team update');
 return member.guild.members.fetch(member.id);
}

const SHIFT_LOG_CHANNEL = ID.shiftLogs;
const PACIFIC_TZ = 'America/Los_Angeles';
function pacificParts(date=new Date()){
 const p=new Intl.DateTimeFormat('en-US',{timeZone:PACIFIC_TZ,weekday:'short',year:'numeric',month:'numeric',day:'numeric',hour:'numeric',minute:'numeric',second:'numeric',hourCycle:'h23'}).formatToParts(date);
 const o={};for(const x of p)if(x.type!=='literal')o[x.type]=x.value;
 return {year:+o.year,month:+o.month,day:+o.day,hour:+o.hour,minute:+o.minute,second:+o.second,weekday:o.weekday};
}
function pacificWallDate(y,m,d,h=18,mi=0){
 const target=Date.UTC(y,m-1,d,h,mi,0);let guess=target;
 for(let n=0;n<3;n++){const p=pacificParts(new Date(guess));const represented=Date.UTC(p.year,p.month-1,p.day,p.hour,p.minute,p.second);guess+=target-represented;}
 return new Date(guess);
}
function fridayBoundary(date=new Date()){
 const p=pacificParts(date), pseudo=Date.UTC(p.year,p.month-1,p.day);
 const weekday=new Date(pseudo).getUTCDay();
 let back=(weekday-5+7)%7;
 let d=new Date(pseudo-back*86400000);
 let boundary=pacificWallDate(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),18);
 if(date<boundary){d=new Date(d.getTime()-7*86400000);boundary=pacificWallDate(d.getUTCFullYear(),d.getUTCMonth()+1,d.getUTCDate(),18);}
 return boundary;
}
function nextFridayBoundary(date){return new Date(fridayBoundary(date).getTime()+7*86400000);}
function ensureWave(guildId){
 db.waves[guildId]??={startAt:fridayBoundary(new Date()).toISOString(),history:[],pending:null};
 return db.waves[guildId];
}
function shiftWorkedSegments(shift,now=Date.now()){
 const segs=[...(shift.segments||[])];
 if(shift.status==='working'&&shift.currentSegmentStart)segs.push({start:shift.currentSegmentStart,end:new Date(now).toISOString()});
 return segs;
}
function sumSegmentsInRange(segments,startMs,endMs){
 return segments.reduce((sum,x)=>{const a=Math.max(new Date(x.start).getTime(),startMs),b=Math.min(new Date(x.end).getTime(),endMs);return sum+Math.max(0,b-a);},0);
}
function formatDuration(ms){
 const mins=Math.floor(Math.max(0,ms)/60000),h=Math.floor(mins/60),m=mins%60;
 return h?`${h}h ${m}m`:`${m}m`;
}
function shiftManageRows(){
 return [new ActionRowBuilder().addComponents(
  new ButtonBuilder().setCustomId('shift_start').setLabel('Start').setEmoji('🟢').setStyle(ButtonStyle.Success),
  new ButtonBuilder().setCustomId('shift_break').setLabel('Break').setEmoji('☕').setStyle(ButtonStyle.Secondary),
  new ButtonBuilder().setCustomId('shift_stop').setLabel('Stop').setEmoji('🛑').setStyle(ButtonStyle.Danger)
 )];
}
async function shiftLog(title,description){
 await sendTo(SHIFT_LOG_CHANNEL,{embeds:[embed(title,description)]});
}

async function applicationSubmit(i,type,answers){
 const app={id:`${Date.now()}-${i.user.id}`,userId:i.user.id,username:i.user.username,type,answers,status:'Pending',createdAt:new Date().toISOString()};db.applications.push(app);save();
 const e=embed('Membership Application',`**Applicant:** <@${i.user.id}>\n**Discord:** ${i.user.tag}\n**Status:** Pending\n\n${answers.map((a,n)=>`**${n+1}. ${a.label}**\n${a.value}`).join('\n\n')}`);
 const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`app_accept:${app.id}`).setLabel('Accept').setStyle(ButtonStyle.Success),new ButtonBuilder().setCustomId(`app_deny:${app.id}`).setLabel('Deny').setStyle(ButtonStyle.Danger));
 const panel=applicationImage(e);await sendTo(ID.application,{content:`<@&${ID.support}>`,allowedMentions:{roles:[ID.support]},...panel,components:[row]}); await i.reply({content:'Your application has been submitted. Leadership will review it soon.',ephemeral:true});
}
const commands=[
 new SlashCommandBuilder().setName('application').setDescription('Post the membership application panel.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
 new SlashCommandBuilder().setName('regulations').setDescription('Post the La Couronne regulations menu.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
 new SlashCommandBuilder().setName('ticket-panel').setDescription('Post the Support and HR ticket panel.').setDefaultMemberPermissions(PermissionFlagsBits.ManageGuild),
 new SlashCommandBuilder().setName('start-deployment').setDescription('Start a La Couronne deployment.')
   .addStringOption(o=>o.setName('type').setDescription('Deployment type').setRequired(true).addChoices({name:'Normal',value:'Normal'},{name:'Training',value:'Training'},{name:'Special',value:'Special'},{name:'Patrol',value:'Patrol'},{name:'Event',value:'Event'}))
   .addUserOption(o=>o.setName('co_host').setDescription('Optional co-host'))
   .addStringOption(o=>o.setName('description').setDescription('Message shown in the deployment post').setMaxLength(1500))
   .addRoleOption(o=>o.setName('notification_role').setDescription('Optional role to notify'))
   .addAttachmentOption(o=>o.setName('banner').setDescription('Optional deployment banner image')),
  new SlashCommandBuilder().setName('end-deployment').setDescription('End the active La Couronne deployment.'),
  new SlashCommandBuilder().setName('shift').setDescription('Manage and view member shifts.')
    .addSubcommand(sc=>sc.setName('manage').setDescription('Open the shift control panel.'))
    .addSubcommand(sc=>sc.setName('active').setDescription('See members currently on shift or break.'))
    .addSubcommand(sc=>sc.setName('leaderboard').setDescription('See this wave’s shift-time leaderboard.')),
  new SlashCommandBuilder().setName('wave').setDescription('Manage weekly waves.')
    .addSubcommand(sc=>sc.setName('log').setDescription('Preview and approve the current wave report.')),
  new SlashCommandBuilder().setName('promote').setDescription('Promote a member to a La Couronne rank.').addUserOption(o=>o.setName('member').setDescription('Member').setRequired(true)).addStringOption(o=>o.setName('rank').setDescription('New rank').setRequired(true).addChoices(...RANKS.map(([name,id])=>({name,value:id})))).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(true).setMaxLength(1000)),
 new SlashCommandBuilder().setName('demote').setDescription('Demote a member to a lower La Couronne rank.').addUserOption(o=>o.setName('member').setDescription('Member').setRequired(true)).addStringOption(o=>o.setName('rank').setDescription('New lower rank').setRequired(true).addChoices(...RANKS.map(([name,id])=>({name,value:id})))).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(true).setMaxLength(1000)),
 new SlashCommandBuilder().setName('infraction').setDescription('Issue an official infraction.').addUserOption(o=>o.setName('member').setDescription('Member receiving the infraction').setRequired(true)).addStringOption(o=>o.setName('type').setDescription('Infraction type').setRequired(true).addChoices({name:'Notice',value:'Notice'},{name:'Warning',value:'Warning'},{name:'Strike',value:'Strike'},{name:'Suspension (Management only)',value:'Suspension'},{name:'Termination (Management only)',value:'Termination'})).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(true).setMaxLength(1000)).addStringOption(o=>o.setName('appeal').setDescription('Can this be appealed?').setRequired(true).addChoices({name:'Appealable',value:'Appealable'},{name:'Not Appealable',value:'Not Appealable'})),
 new SlashCommandBuilder().setName('announce').setDescription('Post an official announcement.').addStringOption(o=>o.setName('title').setDescription('Title').setRequired(true).setMaxLength(200)).addStringOption(o=>o.setName('message').setDescription('Message').setRequired(true).setMaxLength(3500)).addChannelOption(o=>o.setName('channel').setDescription('Target channel').addChannelTypes(ChannelType.GuildText)),
 new SlashCommandBuilder().setName('timeout').setDescription('Timeout a member.').addUserOption(o=>o.setName('member').setDescription('Member').setRequired(true)).addIntegerOption(o=>o.setName('minutes').setDescription('1 to 40320 minutes').setRequired(true).setMinValue(1).setMaxValue(40320)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(true).setMaxLength(1000)),
 new SlashCommandBuilder().setName('kick').setDescription('Kick a member.').addUserOption(o=>o.setName('member').setDescription('Member').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(true).setMaxLength(1000)),
 new SlashCommandBuilder().setName('ban').setDescription('Ban a member.').addUserOption(o=>o.setName('member').setDescription('Member').setRequired(true)).addStringOption(o=>o.setName('reason').setDescription('Reason').setRequired(true).setMaxLength(1000)),
 new SlashCommandBuilder().setName('activity').setDescription('View message activity.').addUserOption(o=>o.setName('member').setDescription('Optional member')),
 new SlashCommandBuilder().setName('applications').setDescription('View recent applications.')
].map(c=>c.toJSON());
async function register(){const rest=new REST({version:'10'}).setToken(DISCORD_TOKEN);await rest.put(Routes.applicationGuildCommands(CLIENT_ID,GUILD_ID),{body:commands});console.log('Slash commands registered.');}
async function processExpiredSuspensions(){
 const now=Date.now();let changed=false;
 for(const rec of db.infractions.filter(x=>x.type==='Suspension'&&x.status!=='Expired'&&x.expiresAt&&new Date(x.expiresAt).getTime()<=now)){
  const stillSuspended=db.infractions.some(x=>x.type==='Suspension'&&x.guildId===rec.guildId&&x.userId===rec.userId&&x.id!==rec.id&&x.status!=='Expired'&&x.expiresAt&&new Date(x.expiresAt).getTime()>now);
  if(!stillSuspended){
   const g=client.guilds.cache.get(rec.guildId)||await client.guilds.fetch(rec.guildId).catch(()=>null);if(!g)continue;
   const m=await g.members.fetch(rec.userId).catch(()=>null);if(!m)continue;
   if(m.roles.cache.has(ID.suspended))await m.roles.remove(ID.suspended,'Seven-day La Couronne suspension expired');
   const e=embed('Suspension Completed',`<@${rec.userId}>'s seven-day suspension has ended. The Suspended role has been removed.\n\n**Family Above All.**`);
   await sendTo(ID.infractions,{content:`<@${rec.userId}>`,allowedMentions:{users:[rec.userId]},...brandedImage(e)});
   await sendTo(ID.infractionLogs,{content:`<@${rec.userId}>`,allowedMentions:{users:[rec.userId]},...brandedImage(e)});
  }
  rec.status='Expired';rec.expiredAt=new Date().toISOString();changed=true;
 }
 if(changed)save();
}
const client=new Client({intents:[GatewayIntentBits.Guilds,GatewayIntentBits.GuildMembers,GatewayIntentBits.GuildMessages,GatewayIntentBits.MessageContent],partials:[Partials.Channel]});
client.once(Events.ClientReady,async c=>{console.log(`La Couronne Automations online as ${c.user.tag}`);await processExpiredSuspensions().catch(console.error);setInterval(()=>processExpiredSuspensions().catch(console.error),60*1000);});
client.on(Events.MessageCreate,m=>{if(!m.guild||m.author.bot)return;const k=`${m.guild.id}:${m.author.id}`;db.activity[k]??={messages:0,lastActive:null};db.activity[k].messages++;db.activity[k].lastActive=new Date().toISOString();if(db.activity[k].messages%10===0)save();});
client.on(Events.InteractionCreate,async i=>{try{
 if(i.isChatInputCommand()){
  const n=i.commandName;
  if(['promote','demote','announce','kick','ban','applications','start-deployment','end-deployment'].includes(n)&&!isManagement(i))return i.reply({content:'This command is reserved for Management.',ephemeral:true});
  if(n==='timeout'&&!isManagement(i)&&!hasRole(i,ID.support))return i.reply({content:'Only Support or Management can timeout members.',ephemeral:true});
  if(n==='infraction'&&!isManagement(i)&&!hasRole(i,ID.support))return i.reply({content:'Only Support or Management can issue infractions.',ephemeral:true});
  if(n==='shift'&&!hasRole(i,ID.member))return i.reply({content:'Only members with the Member role can use shift commands.',ephemeral:true});
  if(n==='wave'&&!isManagement(i))return i.reply({content:'Only Management can manage weekly waves.',ephemeral:true});

  if(n==='shift'){
    const sub=i.options.getSubcommand(),key=`${i.guild.id}:${i.user.id}`,sh=db.shifts[key];
    if(sub==='manage'){
      const status=sh?.status==='working'?'🟢 Working':sh?.status==='break'?'☕ On break':'Not currently on shift';
      return i.reply({embeds:[embed('Shift Management',`**Your status:** ${status}\nChoose an action below to manage your shift.`)],components:shiftManageRows(),ephemeral:true});
    }
    if(sub==='active'){
      const active=Object.entries(db.shifts).filter(([k,v])=>k.startsWith(`${i.guild.id}:`)&&['working','break'].includes(v.status));
      const lines=active.map(([k,v])=>`<@${k.split(':')[1]}> — ${v.status==='working'?'🟢 Working':'☕ On break'}`);
      return i.reply({embeds:[embed('Active Shifts',lines.length?lines.join('\n'):'Nobody is currently on shift.')],ephemeral:true});
    }
    if(sub==='leaderboard'){
      const wave=ensureWave(i.guild.id),start=new Date(wave.startAt).getTime(),end=Date.now(),totals={};
      for(const x of db.shiftSessions.filter(x=>x.guildId===i.guild.id)){totals[x.userId]=(totals[x.userId]||0)+sumSegmentsInRange(x.segments||[],start,end);}
      for(const [k,v] of Object.entries(db.shifts)){if(k.startsWith(`${i.guild.id}:`)){const uid=k.split(':')[1];totals[uid]=(totals[uid]||0)+sumSegmentsInRange(shiftWorkedSegments(v),start,end);}}
      const top=Object.entries(totals).filter(([,ms])=>ms>0).sort((a,b)=>b[1]-a[1]).slice(0,10);
      const lines=top.map(([uid,ms,n])=>`**${n+1}.** <@${uid}> — ${formatDuration(ms)}`);
      return i.reply({embeds:[embed('Weekly Shift Leaderboard',lines.length?lines.join('\n'):'No shift time recorded in this wave yet.')],ephemeral:false});
    }
  } else if(n==='wave'&&i.options.getSubcommand()==='log'){
    const wave=ensureWave(i.guild.id),start=new Date(wave.startAt),end=nextFridayBoundary(start),now=new Date();
    if(wave.pending)return i.reply({content:'A wave report is already awaiting Management approval. Please use its buttons first.',ephemeral:true});
    if(now<end)return i.reply({content:`The current wave is not ready to close yet. The next wave boundary is <t:${Math.floor(end.getTime()/1000)}:F>.`,ephemeral:true});
    const totals={};
    for(const x of db.shiftSessions.filter(x=>x.guildId===i.guild.id)){totals[x.userId]=(totals[x.userId]||0)+sumSegmentsInRange(x.segments||[],start.getTime(),end.getTime());}
    for(const [k,v] of Object.entries(db.shifts)){if(k.startsWith(`${i.guild.id}:`)){const uid=k.split(':')[1];totals[uid]=(totals[uid]||0)+sumSegmentsInRange(shiftWorkedSegments(v, end.getTime()),start.getTime(),end.getTime());}}
    const ranked=Object.entries(totals).filter(([,ms])=>ms>0).sort((a,b)=>b[1]-a[1]);
    const report=ranked.length?ranked.map(([uid,ms,n])=>`**${n+1}.** <@${uid}> — ${formatDuration(ms)}`).join('\n'):'No shift time was recorded during this wave.';
    const pending={id:Date.now().toString(),startAt:start.toISOString(),endAt:end.toISOString(),report,totals,requestedBy:i.user.id};
    wave.pending=pending;save();
    const row=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`wave_confirm:${pending.id}`).setLabel('Confirm & Start Next Wave').setStyle(ButtonStyle.Success),new ButtonBuilder().setCustomId(`wave_cancel:${pending.id}`).setLabel('Cancel').setStyle(ButtonStyle.Danger));
    return i.reply({embeds:[embed('Weekly Wave Report — Approval Required',`**Wave period:** <t:${Math.floor(start.getTime()/1000)}:F> – <t:${Math.floor(end.getTime()/1000)}:F>\n\n${report}\n\nOnly confirming will publish this report and start the next wave.`)],components:[row],ephemeral:true});
  }
  if(n==='start-deployment'){
    const existing=db.deployments[i.guild.id];
    if(existing&&['Open','Live'].includes(existing.status))return i.reply({content:'A deployment is already active. End it before starting another.',ephemeral:true});
    const coHost=i.options.getUser('co_host'),type=i.options.getString('type'),description=i.options.getString('description')||'A La Couronne deployment is now underway. Please attend if you are available.',role=i.options.getRole('notification_role'),banner=i.options.getAttachment('banner');
    const d={id:Date.now().toString(),guildId:i.guild.id,channelId:i.channelId,messageId:null,hostId:i.user.id,coHostId:coHost?.id||null,type,description,bannerUrl:banner?.contentType?.startsWith('image/')?banner.url:null,notificationRoleId:role?.id||null,attendees:[],status:'Open',createdAt:new Date().toISOString()};
    const payload={embeds:[deploymentEmbed(d)],components:deploymentButtons(d)};
    if(role){payload.content=`<@&${role.id}>`;payload.allowedMentions={roles:[role.id]};}
    const posted=await i.channel.send(payload);d.messageId=posted.id;db.deployments[i.guild.id]=d;save();
    await i.reply({content:`Deployment started successfully: ${posted}`,ephemeral:true});
    await log(`Deployment started • Host ${i.user.tag} • Type ${type} • ${posted.url}`);
   } else if(n==='end-deployment'){
    const d=db.deployments[i.guild.id];if(!d||!['Open','Live'].includes(d.status))return i.reply({content:'There is no active deployment to end.',ephemeral:true});
    await finishDeployment(i.guild,d.id,i.user.id);await i.reply({content:'The deployment has been ended.',ephemeral:true});await log(`Deployment ended by ${i.user.tag} • Deployment #${d.id}`);
   } else if(n==='application'){
   const e=embed('Join La Couronne','Submit a membership application to join the family. Our Support Team will review your submission.\n\n**Family Above All.**').addFields({name:'Membership Application',value:'Apply to join La Couronne.'});
   const r=new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId('apply_member').setLabel('Membership Application').setStyle(ButtonStyle.Primary));await i.channel.send({...applicationImage(e),components:[r]});await i.reply({content:'Application panel posted.',ephemeral:true});
  } else if(n==='regulations'){
   const menu=new StringSelectMenuBuilder().setCustomId('rules_menu').setPlaceholder('Choose a regulations section').addOptions({label:'General Regulations',value:'general',emoji:'📜'},{label:'ERLC Roleplay Regulations',value:'roleplay',emoji:'🚘'},{label:'Activity & Attendance',value:'activity',emoji:'📅'},{label:'Disciplinary System',value:'discipline',emoji:'⚖️'});await i.channel.send({embeds:[embed('Official Regulations','Select a category to review La Couronne regulations.')],components:[new ActionRowBuilder().addComponents(menu)]});await i.reply({content:'Regulations panel posted.',ephemeral:true});
  } else if(n==='ticket-panel'){
   const menu=new StringSelectMenuBuilder().setCustomId('ticket_type').setPlaceholder('Choose a ticket type').addOptions({label:'Support Ticket',value:'support',description:'General help and member support',emoji:'🎫'},{label:'HR Ticket',value:'hr',description:'Confidential Human Resources matters',emoji:'⚖️'});await i.channel.send({embeds:[embed('La Couronne Support','Need assistance? Select a ticket type below. Support tickets are handled by Support; HR tickets are handled by Management.')],components:[new ActionRowBuilder().addComponents(menu)]});await i.reply({content:'Ticket panel posted.',ephemeral:true});
  } else if(n==='promote'||n==='demote'){
   const u=i.options.getUser('member'),rid=i.options.getString('rank'),reason=i.options.getString('reason'),m=await i.guild.members.fetch(u.id);const target=RANKS.find(x=>x[1]===rid);if(!target)throw Error('Invalid rank.');const old=RANKS.find(x=>m.roles.cache.has(x[1]));if(n==='demote'&&old&&RANKS.findIndex(x=>x[1]===rid)>=RANKS.findIndex(x=>x[1]===old[1]))return i.reply({content:'The selected rank is not lower than the member’s current rank.',ephemeral:true});await applyRank(m,rid);
   const oldName=old?.[0]||'Unranked';const e=embed(n==='promote'?'A New Promotion':'Official Demotion',`**Member:** <@${u.id}>\n**${n==='promote'?'New':'Previous'} rank:** ${n==='promote'?target[0]:oldName}\n**${n==='promote'?'Previous':'New'} rank:** ${n==='promote'?oldName:target[0]}\n**Reason:** ${reason}\n**Authorized by:** ${i.user}\n\nFamily Above All. 👑`);const ping={content:`<@${u.id}>`,allowedMentions:{users:[u.id]}};if(n==='promote')await sendTo(ID.promotions,{...ping,embeds:[e]});else{const demotionPayload=brandedImage(e);await sendTo(ID.infractions,{...ping,...demotionPayload});await sendTo(ID.infractionLogs,{...ping,...brandedImage(e)});}await i.reply({content:`${n==='promote'?'Promoted':'Demoted'} ${u.tag} to ${target[0]}.`,ephemeral:true});await log(`/${n} • ${i.user.tag} • ${u.tag} • ${oldName} → ${target[0]} • ${reason}`);
  } else if(n==='infraction'){
   const u=i.options.getUser('member'),type=i.options.getString('type'),reason=i.options.getString('reason'),appeal=i.options.getString('appeal');if(['Termination','Suspension'].includes(type)&&!isManagement(i))return i.reply({content:`Only Management can issue ${type}.`,ephemeral:true});const target=await i.guild.members.fetch(u.id);const rec={id:Date.now().toString(),guildId:i.guild.id,userId:u.id,type,reason,appeal,issuer:i.user.id,createdAt:new Date().toISOString(),status:'Active'};if(type==='Suspension'){rec.expiresAt=new Date(Date.now()+7*24*60*60*1000).toISOString();await target.roles.add(ID.suspended,'Seven-day La Couronne suspension');}if(type==='Termination'){const removeRoles=target.roles.cache.filter(r=>r.id!==i.guild.id&&r.id!==ID.member).map(r=>r.id);if(removeRoles.length)await target.roles.remove(removeRoles,'Termination infraction');if(!target.roles.cache.has(ID.member))await target.roles.add(ID.member);await target.roles.add(ID.terminated);}db.infractions.push(rec);save();const e=embed('Official Infraction',`**Member:** <@${u.id}>\n**Infraction:** ${type}\n**Reason:** ${reason}\n**Appeal Status:** ${appeal}\n**Issued by:** ${i.user}${rec.expiresAt?`\n**Suspension ends:** <t:${Math.floor(new Date(rec.expiresAt).getTime()/1000)}:F>`:''}`);const ping={content:`<@${u.id}>`,allowedMentions:{users:[u.id]}};const payload=brandedImage(e);await sendTo(ID.infractions,{...ping,...payload});await sendTo(ID.infractionLogs,{...ping,...payload});await i.reply({content:`${type} recorded for ${u.tag}.${rec.expiresAt?` The suspension expires in seven days (<t:${Math.floor(new Date(rec.expiresAt).getTime()/1000)}:F>).`:''}`,ephemeral:true});await log(`/infraction • ${i.user.tag} • ${u.tag} • ${type} • ${appeal} • ${reason}`);
  } else if(n==='announce'){const ch=i.options.getChannel('channel')||i.channel;const announcement=brandedImage(embed(i.options.getString('title'),i.options.getString('message')));await ch.send(announcement);await i.reply({content:`Announcement posted in ${ch}.`,ephemeral:true});await log(`/announce • ${i.user.tag} • #${ch.name}`);
  } else if(n==='timeout'||n==='kick'||n==='ban'){const u=i.options.getUser('member'),reason=i.options.getString('reason'),m=await i.guild.members.fetch(u.id);if(n==='timeout')await m.timeout(i.options.getInteger('minutes')*60000,reason);if(n==='kick')await m.kick(reason);if(n==='ban')await i.guild.members.ban(u.id,{reason});await i.reply({content:`${u.tag} ${n==='timeout'?'was timed out':n+'ed'} successfully.`,ephemeral:true});await log(`/${n} • ${i.user.tag} • ${u.tag} • ${reason}`);
  } else if(n==='activity'){const u=i.options.getUser('member')||i.user,a=db.activity[`${i.guild.id}:${u.id}`]||{messages:0,lastActive:null};await i.reply({embeds:[embed('Member Activity',`**Member:** ${u}\n**Messages counted:** ${a.messages}\n**Last active:** ${a.lastActive?`<t:${Math.floor(new Date(a.lastActive).getTime()/1000)}:R>`:'Not recorded'}`)],ephemeral:true});
  } else if(n==='applications'){const latest=db.applications.slice(-10).reverse();await i.reply({embeds:[embed('Latest Applications',latest.length?latest.map(a=>`**${a.type}** • <@${a.userId}> • ${a.status}`).join('\n'):'No applications yet.')],ephemeral:true});}
 }
 if(i.isStringSelectMenu()){
  if(i.customId==='rules_menu'){const pages={general:['General Regulations','Respect all members. No harassment, discrimination, bullying, spam, or unauthorized advertising. Keep private information confidential and follow staff instructions.'],roleplay:['ERLC Roleplay Regulations','Follow the rules of the ERLC server. No exploiting, trolling, or random killing. Keep roleplay realistic and cooperative. Respect all players.'],activity:['Activity & Attendance','Attend events you sign up for. Notify leadership when unavailable. Never fake activity or attendance. Check announcements for schedule changes.'],discipline:['Disciplinary System','Violations may result in a warning, strike, timeout, demotion, suspension, or removal. Appeals should be submitted respectfully to leadership.']};const [t,d]=pages[i.values[0]];return i.reply({embeds:[embed(t,d)],ephemeral:true});}
  if(i.customId==='ticket_type'){const type=i.values[0];const modal=new ModalBuilder().setCustomId(`ticket_reason:${type}`).setTitle(type==='hr'?'HR Ticket':'Support Ticket');modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId('reason').setLabel('How can we help?').setStyle(TextInputStyle.Paragraph).setPlaceholder('Explain the reason for this ticket.').setRequired(true).setMaxLength(1500)));return i.showModal(modal);}
 }
 if(i.isButton()){
   if(['shift_start','shift_break','shift_stop'].includes(i.customId)){
    if(!hasRole(i,ID.member))return i.reply({content:'Only members with the Member role can manage shifts.',ephemeral:true});
    const key=`${i.guild.id}:${i.user.id}`,now=new Date(),v=db.shifts[key];
    if(i.customId==='shift_start'){
      if(v&&['working','break'].includes(v.status))return i.reply({content:'You already have an active shift. Stop it before starting another.',ephemeral:true});
      db.shifts[key]={guildId:i.guild.id,userId:i.user.id,status:'working',startedAt:now.toISOString(),currentSegmentStart:now.toISOString(),segments:[]};save();
      await shiftLog('Shift Started',`**Member:** ${i.user}\n**Started:** <t:${Math.floor(now.getTime()/1000)}:F>`);
      return i.reply({content:'Your shift has started.',ephemeral:true});
    }
    if(!v||!['working','break'].includes(v.status))return i.reply({content:'You do not have an active shift.',ephemeral:true});
    if(i.customId==='shift_break'){
      if(v.status==='break')return i.reply({content:'You are already on break.',ephemeral:true});
      v.segments.push({start:v.currentSegmentStart,end:now.toISOString()});v.currentSegmentStart=null;v.status='break';v.breakStartedAt=now.toISOString();save();
      await shiftLog('Shift Break Started',`**Member:** ${i.user}\n**Time:** <t:${Math.floor(now.getTime()/1000)}:F>`);
      return i.reply({content:'Your break has started. Break time will not count toward your shift.',ephemeral:true});
    }
    if(v.status==='working')v.segments.push({start:v.currentSegmentStart,end:now.toISOString()});
    const total=v.segments.reduce((sum,x)=>sum+Math.max(0,new Date(x.end)-new Date(x.start)),0);
    db.shiftSessions.push({guildId:i.guild.id,userId:i.user.id,startedAt:v.startedAt,endedAt:now.toISOString(),segments:v.segments,totalMs:total});
    delete db.shifts[key];save();
    await shiftLog('Shift Stopped',`**Member:** ${i.user}\n**Total worked:** ${formatDuration(total)}\n**Stopped:** <t:${Math.floor(now.getTime()/1000)}:F>`);
    return i.reply({content:`Your shift has stopped. Total worked: ${formatDuration(total)}.`,ephemeral:true});
   }
   if(i.customId.startsWith('wave_confirm:')||i.customId.startsWith('wave_cancel:')){
    if(!isManagement(i))return i.reply({content:'Only Management can approve or cancel a wave report.',ephemeral:true});
    const [action,id]=i.customId.split(':'),wave=ensureWave(i.guild.id);
    if(!wave.pending||wave.pending.id!==id)return i.reply({content:'This wave approval is no longer pending.',ephemeral:true});
    if(action==='wave_cancel'){wave.pending=null;save();await i.update({content:'Wave report cancelled. The current wave remains open.',embeds:[],components:[]});return;}
    const p=wave.pending;
    await sendTo(SHIFT_LOG_CHANNEL,{embeds:[embed('Weekly Wave Results',`**Wave period:** <t:${Math.floor(new Date(p.startAt).getTime()/1000)}:F> – <t:${Math.floor(new Date(p.endAt).getTime()/1000)}:F>\n\n${p.report}\n\n**Approved by:** ${i.user}\n**Next wave started:** <t:${Math.floor(new Date(p.endAt).getTime()/1000)}:F>`)]});
    wave.history.push({id:p.id,startAt:p.startAt,endAt:p.endAt,approvedBy:i.user.id,loggedAt:new Date().toISOString(),totals:p.totals});
    wave.startAt=p.endAt;wave.pending=null;save();
    await i.update({content:'Wave report approved and logged. The next wave is now open.',embeds:[],components:[]});
    await log(`Weekly wave ${p.id} approved by ${i.user.tag}`);
    return;
   }
   if(i.customId.startsWith('deployment_attend:')){
    const id=i.customId.split(':')[1],d=db.deployments[i.guildId];
    if(!d||d.id!==id||d.status!=='Open')return i.reply({content:'This deployment is no longer accepting attendees.',ephemeral:true});
    if(d.attendees.includes(i.user.id))return i.reply({content:'You are already registered as attending.',ephemeral:true});
    d.attendees.push(i.user.id);save();await i.message.edit({embeds:[deploymentEmbed(d)],components:deploymentButtons(d)});
    return i.reply({content:'You have been marked as attending. Thank you!',ephemeral:true});
   }
   if(i.customId.startsWith('deployment_attendees:')){
    const id=i.customId.split(':')[1],d=db.deployments[i.guildId];
    if(!d||d.id!==id)return i.reply({content:'Deployment record not found.',ephemeral:true});
    const names=d.attendees.length?(await Promise.all(d.attendees.slice(0,50).map(async uid=>{const u=await client.users.fetch(uid).catch(()=>null);return u?`• ${u.tag}`:`• ${uid}`;}))).join('\\n'):'Nobody has registered yet.';
    return i.reply({content:`**Attending (${d.attendees.length}):**\\n${names}${d.attendees.length>50?'\\n…and more.':''}`,ephemeral:true});
   }
   if(i.customId.startsWith('deployment_start:')){
    const id=i.customId.split(':')[1],d=db.deployments[i.guildId];
    if(!d||d.id!==id||d.status!=='Open')return i.reply({content:'This deployment has already started or ended.',ephemeral:true});
    if(!isManagement(i)&&i.user.id!==d.hostId&&i.user.id!==d.coHostId)return i.reply({content:'Only Management, the host, or the co-host can start this deployment.',ephemeral:true});
    await startDeployment(i.guild,id,i.user.id);await i.reply({content:`Deployment started. ${d.attendees.length} attendee(s) have been notified.`,ephemeral:true});await log(`Deployment started by ${i.user.tag} • Deployment #${id} • ${d.attendees.length} attendees pinged`);return;
   }
   if(i.customId.startsWith('deployment_end:')){
    const id=i.customId.split(':')[1],d=db.deployments[i.guildId];
    if(!d||d.id!==id||!['Open','Live'].includes(d.status))return i.reply({content:'This deployment is no longer active.',ephemeral:true});
    if(!isManagement(i)&&i.user.id!==d.hostId&&i.user.id!==d.coHostId)return i.reply({content:'Only Management, the host, or the co-host can end this deployment.',ephemeral:true});
    await finishDeployment(i.guild,id,i.user.id);await i.reply({content:'The deployment has been ended.',ephemeral:true});await log(`Deployment ended by ${i.user.tag} • Deployment #${id}`);return;
   }
  if(i.customId==='apply_member'){const qs=[['roblox','Roblox username'],['timezone','Time zone'],['experience','ERLC experience'],['why','Why join La Couronne?'],['agreement','Do you agree to follow the rules?']];const modal=new ModalBuilder().setCustomId('modal_member').setTitle('Membership Application');for(const [id,label] of qs)modal.addComponents(new ActionRowBuilder().addComponents(new TextInputBuilder().setCustomId(id).setLabel(label).setStyle(TextInputStyle.Paragraph).setRequired(true).setMaxLength(800)));return i.showModal(modal);}
  if(i.customId.startsWith('app_accept:')||i.customId.startsWith('app_deny:')){
   if(!canReview(i))return i.reply({content:'Only Support or Management may review applications.',ephemeral:true});
   const [act,id]=i.customId.split(':');const a=db.applications.find(x=>x.id===id);
   if(!a||a.status!=='Pending')return i.reply({content:'This application has already been reviewed or cannot be found.',ephemeral:true});
   const accepted=act==='app_accept';a.status=accepted?'Accepted':'Denied';a.reviewedBy=i.user.id;a.reviewedAt=new Date().toISOString();
   if(accepted){const m=await i.guild.members.fetch(a.userId).catch(()=>null);if(m&&a.type==='membership'){await m.roles.remove(ID.oldJoin).catch(()=>{});await m.roles.add([ID.ghost,ID.member,ID.permanentMember,ID.lowRankTeam,RANKS[0][1]]);}}
   save();const upd=EmbedBuilder.from(i.message.embeds[0]).setFooter({text:`Status: ${a.status} • Reviewed by ${i.user.username}`});await i.update({embeds:[upd],components:[]});
   const result=embed('La Couronne — Application Results',accepted?`<@${a.userId}> has successfully passed their membership application!\n\nWelcome to La Couronne! Your membership has been approved, and your roles have been assigned.\n\nPlease take some time to read through the **Regulations** and **Structure** channels so you can understand how the family works.\n\n**Status:** APPROVED\n\n*Family Above All.*`:`<@${a.userId}>, unfortunately, your membership application has been denied.\n\nDon't worry! You are welcome to redo your application and try again.\n\n**Status:** DENIED\n\n*Family Above All.*`);
   await sendTo(ID.applicationResults,{content:`<@${a.userId}>`,allowedMentions:{users:[a.userId]},embeds:[result]});
   const user=await client.users.fetch(a.userId).catch(()=>null);if(user)await user.send(`Your La Couronne ${a.type} application has been **${a.status.toLowerCase()}**.`).catch(()=>{});
   await log(`Application ${a.status} • ${i.user.tag} • applicant ${a.userId} • ${a.type}`);return;
  }
  if(i.customId.startsWith('ticket_claim:')){const id=i.customId.split(':')[1],t=db.tickets[id];if(!t||!canManageTicket(i))return i.reply({content:'Only Support or Management can claim tickets.',ephemeral:true});if(t.claimedBy)return i.reply({content:`Already claimed by <@${t.claimedBy}>.`,ephemeral:true});t.claimedBy=i.user.id;save();const claimantSlug=i.user.username.toLowerCase().replace(/[^a-z0-9-]/g,'-').replace(/-+/g,'-').replace(/^-|-$/g,'').slice(0,20)||'staff';await i.channel.setName(`${claimantSlug}-${id}`).catch(async err=>{console.error('Failed to rename claimed ticket:',err);});await i.channel.send({embeds:[embed('Ticket Claimed',`This ticket is now being handled by ${i.user}.`)]});await i.reply({content:'Ticket claimed.',ephemeral:true});await log(`Ticket #${id} claimed by ${i.user.tag}`);return;}
  if(i.customId.startsWith('ticket_close:')){const id=i.customId.split(':')[1],t=db.tickets[id];if(!t)return i.reply({content:'Ticket record not found.',ephemeral:true});await i.reply({content:'Closing ticket and preparing transcript…',ephemeral:true});const msgs=await i.channel.messages.fetch({limit:100});const lines=[`La Couronne Ticket Transcript #${id}`,`Type: ${t.type}`,`Opened by: ${t.ownerId}`,`Closed by: ${i.user.tag}`,`Created: ${t.createdAt}`,''];for(const m of [...msgs.values()].sort((a,b)=>a.createdTimestamp-b.createdTimestamp))lines.push(`[${new Date(m.createdTimestamp).toISOString()}] ${m.author.tag}: ${m.content||'[embed/attachment]'}`);const file=new AttachmentBuilder(Buffer.from(lines.join('\n'),'utf8'),{name:`ticket-${id}-transcript.txt`});await sendTo(ID.ticketLogs,{embeds:[embed(`Ticket #${id} Closed`,`**Type:** ${t.type}\n**Opened by:** <@${t.ownerId}>\n**Closed by:** ${i.user}`)],files:[file]});t.closedAt=new Date().toISOString();t.closedBy=i.user.id;save();await i.channel.delete(`Ticket #${id} closed by ${i.user.tag}`).catch(()=>{});await log(`Ticket #${id} closed by ${i.user.tag}`);return;}
 }
 if(i.isModalSubmit()){
  if(i.customId.startsWith('ticket_reason:')){const type=i.customId.split(':')[1],reason=i.fields.getTextInputValue('reason');db.ticketCounter++;const id=String(db.ticketCounter).padStart(4,'0');const roleId=type==='hr'?ID.management:ID.support;const safe=i.user.username.toLowerCase().replace(/[^a-z0-9-]/g,'').slice(0,18)||'member';const ch=await i.guild.channels.create({name:`${type}-ticket-${id}-${safe}`,type:ChannelType.GuildText,topic:`La Couronne ${type} ticket #${id} | opener ${i.user.id}`,permissionOverwrites:[{id:i.guild.roles.everyone.id,deny:[PermissionFlagsBits.ViewChannel]},{id:i.user.id,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.AttachFiles]},{id:roleId,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.ManageMessages]},{id:ID.management,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.ManageMessages]},...(type==='support'?[{id:ID.support,allow:[PermissionFlagsBits.ViewChannel,PermissionFlagsBits.SendMessages,PermissionFlagsBits.ReadMessageHistory,PermissionFlagsBits.ManageMessages]}]:[])]});db.tickets[id]={id,type,ownerId:i.user.id,reason,createdAt:new Date().toISOString(),channelId:ch.id,claimedBy:null};save();const rows=[new ActionRowBuilder().addComponents(new ButtonBuilder().setCustomId(`ticket_claim:${id}`).setLabel('Claim Ticket').setStyle(ButtonStyle.Primary),new ButtonBuilder().setCustomId(`ticket_close:${id}`).setLabel('Close Ticket').setStyle(ButtonStyle.Danger))];await ch.send({content:`<@${i.user.id}> <@&${roleId}>`,allowedMentions:{users:[i.user.id],roles:[roleId]},embeds:[embed(`${type==='hr'?'HR':'Support'} Ticket #${id}`,`**Opened by:** ${i.user}\n**Reason:** ${reason}\n\nA staff member will assist you shortly.`)],components:rows});await i.reply({content:`Your ticket has been created: ${ch}`,ephemeral:true});await log(`Ticket #${id} opened • ${type} • ${i.user.tag} • ${reason}`);return;}
  const qs=[['roblox','Roblox username'],['timezone','Time zone'],['experience','ERLC experience'],['why','Why join La Couronne?'],['agreement','Do you agree to follow the rules?']];const answers=qs.map(([id,label])=>({label,value:i.fields.getTextInputValue(id)}));await applicationSubmit(i,'membership',answers);
 }
 }catch(e){console.error('Interaction failed:',e);const detail=String(e?.message||'Unknown error').slice(0,900);const msg=`Something went wrong: ${detail}`;if(i.isRepliable()){if(i.deferred||i.replied)await i.followUp({content:msg,ephemeral:true}).catch(()=>{});else await i.reply({content:msg,ephemeral:true}).catch(()=>{});}}
});
process.on('SIGINT',()=>{save();process.exit(0)});process.on('SIGTERM',()=>{save();process.exit(0)});
register().catch(e=>{console.error('Command registration failed:',e);process.exitCode=1;});client.login(DISCORD_TOKEN);
