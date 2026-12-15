import React, {useEffect,useState} from 'react';
import {createRoot} from 'react-dom/client';
import {Area,Bar,BarChart,CartesianGrid,ComposedChart,Legend,Line,ResponsiveContainer,Tooltip,XAxis,YAxis} from 'recharts';
import {database,query,type Catalog} from './database';
import {analytics,type Filters,type Row} from './queries';
import './style.css';

const pages = ['Visão geral','Mercado educacional','Cursos & IES','Demografia','Mercado de trabalho','Oportunidades','Leitura assistida','Comparador','Meus estudos','Catálogo'] as const;
type Page = typeof pages[number];
type DecisionType = 'Abertura de curso'|'Expansão territorial'|'Manutenção de portfólio'|'Atualização de curso';
type Study = {id:string;title:string;decisionType:DecisionType;hypothesis:string;note:string;recommendation:string;filters:Filters;weights:Weights;rows:Row[]};
type Weights = {audience:number;hiring:number;supply:number};
type CensoRow = {curso:string;modalidade:string;ies?:string;ofertas:number;vagas:number;ingressantes:number;matriculas:number;concluintes:number};
type CensoTerritoryRow = {city:number;name:string;ofertas:number;vagas:number;ingressantes:number;matriculas:number;concluintes:number};
type MapShape = {city:number;path:string;bbox:[number,number,number,number]};
type CourseMeta = {curso:string;area_cine:string};
const fallbackWeights:Weights = {audience:35,hiring:40,supply:25};
const filterFieldsByPage:Record<Page,('year'|'city'|'area'|'course')[]> = {
 'Visão geral':['year','city','area','course'],
 'Mercado educacional':['year','city','area','course'],
 'Cursos & IES':['year','city','area','course'],
 Demografia:['year','city','area','course'],
 'Mercado de trabalho':['year','city','area','course'],
 Oportunidades:['year','city','area','course'],
 'Leitura assistida':['year','city','area','course'],
 Comparador:['year','city','area','course'],
 'Meus estudos':['year','city','area','course'],
 Catálogo:[],
};
const labels = {
 population:'População', youth:'Pessoas de 18 a 24 anos', income:'Renda mensal média (R$)', seats:'Vagas',
 enroll:'Matrículas', graduates:'Concluintes', courses:'Ofertas de cursos', institutions:'Presenças institucionais',
 jobs:'Vínculos formais', wage:'Remuneração média ponderada (R$)', hires:'Admissões', exits:'Desligamentos',
 balance:'Saldo formal', audience:'Público jovem (0–100)', hiring:'Contratação (0–100)',
 supply:'Oferta relativamente baixa (0–100)',score:'Score (0–100)',
} satisfies Partial<Record<keyof Row,string>>;
type Metric = keyof typeof labels;
const metrics: Record<Page,Metric[]> = {
 'Visão geral':['population','enroll','jobs','balance'],
 'Mercado educacional':['courses','institutions','seats','enroll','graduates'],
 'Cursos & IES':[],
 Demografia:['population','youth','income'],
 'Mercado de trabalho':['jobs','wage','hires','exits','balance'],
 Oportunidades:['score','audience','hiring','supply'],
 'Leitura assistida':[],
 Comparador:['population','youth','seats','jobs','balance','score'],
 'Meus estudos':['population','enroll','jobs','balance','score'], Catálogo:[],
};
const format = (n:number) => Number.isFinite(n)?n.toLocaleString('pt-BR',{maximumFractionDigits:2}):'—';
const initial = {year:2025,city:0,area:0};
const storageKey = 'exploreedu-studies-v1';
function areaFromCine(area:string) { const text=area.toLocaleLowerCase('pt-BR'); if(/saúde|bem-estar/.test(text)) return 2; if(/negócios|administra|direito/.test(text)) return 3; if(/engenharia|construção|manufatura/.test(text)) return 4; if(/computação|tecnologia|informação|comunicação/.test(text)) return 1; return 0; }
function courseSectorProfile(course:string, cine:string) { const text=course.toLocaleLowerCase('pt-BR'); if(/educação física/.test(text)) return {label:'Academias, clubes e condicionamento físico',cnaes:['9313-1/00 · Academias e condicionamento físico','9319-1/01 · Produção e promoção de eventos esportivos','9319-1/99 · Outras atividades esportivas']}; if(/enfermagem/.test(text)) return {label:'Hospitais, clínicas e serviços de enfermagem',cnaes:['8610-1 · Atividades de atendimento hospitalar','8630-5 · Atenção ambulatorial','8650-0/01 · Serviços de enfermagem']}; if(/medicina/.test(text)) return {label:'Hospitais, pronto atendimento e consultórios',cnaes:['8610-1 · Atividades de atendimento hospitalar','8630-5/01 · Atividade médica ambulatorial','8630-5/03 · Atividade médica restrita a consultas']}; if(/fisioterapia/.test(text)) return {label:'Clínicas de fisioterapia e reabilitação',cnaes:['8650-0/04 · Serviços de fisioterapia','8630-5 · Atenção ambulatorial','8610-1 · Atendimento hospitalar']}; if(/farmácia|biomedicina/.test(text)) return {label:'Laboratórios, diagnóstico e serviços de saúde',cnaes:['8640-2 · Serviços de complementação diagnóstica','4771-7 · Comércio varejista farmacêutico','8610-1 · Atendimento hospitalar']}; if(/odontologia/.test(text)) return {label:'Clínicas e consultórios odontológicos',cnaes:['8630-5/04 · Atividade odontológica','8610-1 · Atendimento hospitalar']}; if(/nutrição/.test(text)) return {label:'Serviços de nutrição e hospitais',cnaes:['8650-0/02 · Serviços de nutrição','8610-1 · Atendimento hospitalar']}; if(/pedagogia|letras|história|matemática|educação/.test(text)) return {label:'Escolas e atividades de ensino',cnaes:['8511-2 a 8541-4 · Educação básica e superior','8599-6 · Outras atividades de ensino']}; if(/engenharia|arquitetura/.test(text)) return {label:'Construção e serviços técnicos',cnaes:['41–43 · Construção','7112-0 · Serviços de engenharia','7111-1 · Arquitetura']}; if(/administração|cont[aá]beis|gestão|direito|marketing/.test(text)) return {label:'Empresas e serviços empresariais',cnaes:['6911-7 · Serviços advocatícios','6920-6 · Contabilidade','7020-4 · Consultoria em gestão']}; if(/sistemas|computação|análise e desenvolvimento|tecnologia da informação/.test(text)) return {label:'Empresas de tecnologia e serviços de informação',cnaes:['6201-5 · Desenvolvimento de programas','6204-0 · Consultoria em TI','6311-9 · Tratamento de dados']}; return {label:`Atividades econômicas a validar para ${cine||'área CINE'}`,cnaes:['Definir CNAEs prioritários com especialista do curso']}; }

function Table({rows,fields}:{rows:Row[];fields:Metric[]}) {
  return <div className="overflow-x-auto"><table><thead><tr><th>Município</th>{fields.map(k=><th key={k}>{labels[k]}</th>)}</tr></thead>
    <tbody>{rows.map(r=><tr key={r.city}><th scope="row">{r.name}</th>{fields.map(k=><td key={k}>{format(r[k])}</td>)}</tr>)}</tbody>
  </table></div>;
}
function exportStudy(study:Study) {
  const fields=Object.keys(labels) as Metric[];
  const savedWeights=study.weights??fallbackWeights;
  const csv=[['ExploreEdu — estudo de decisão'],['Tipo de decisão',study.decisionType??'Não informado'],['Hipótese',study.hypothesis??'Não informada'],['Recomendação',study.recommendation],['Pesos','Público jovem',savedWeights.audience,'Contratação',savedWeights.hiring,'Oferta baixa',savedWeights.supply],[],['Cenário sintético','Ano','Área (ID)','Município',...fields.map(k=>labels[k])],
    ...study.rows.map(r=>['ExploreEdu',r.year,study.filters.area,r.name,...fields.map(k=>format(r[k]))])]
    .map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(';')).join('\r\n');
  const url=URL.createObjectURL(new Blob(['\uFEFF',csv],{type:'text/csv;charset=utf-8'}));
  const link=document.createElement('a'); link.href=url; link.download='exploreedu-estudo.csv'; link.click();
  setTimeout(()=>URL.revokeObjectURL(url),1000);
}
function MapPanel({rows,shapes,selectedCity,select}:{rows:Row[];shapes:MapShape[];selectedCity:number;select:(city:number)=>void}) {
 const active=new Map(rows.map(row=>[row.city,row]));
 const selected=shapes.find(shape=>shape.city===selectedCity);
 const focus=selected ? (()=>{const [x1,y1,x2,y2]=selected.bbox; const size=Math.max(x2-x1,y2-y1)*1.7; return `${(x1+x2-size)/2} ${(y1+y2-size)/2} ${size} ${size}`;})() : '0 0 600 390';
 const selectedName=active.get(selectedCity)?.name;
 return <section className="panel map-panel"><div><p className="section-kicker">TERRITÓRIOS EM INVESTIGAÇÃO</p><h2>Selecione um município no mapa</h2><p>O mapa apresenta os 497 municípios do Rio Grande do Sul. Os territórios em cor têm dados no recorte aplicado.</p></div>
   <div className={`map ${selected?'map-focus':''}`} aria-label="Mapa municipal do Rio Grande do Sul"><div className="map-focus-title">{selectedName?<>Foco: <b>{selectedName}</b><button onClick={()=>select(0)}>Ver RS</button></>:<>Rio Grande do Sul · municípios do recorte</>}</div><svg viewBox={focus} role="img" aria-label={selectedName?`Mapa ampliado de ${selectedName}`:'Mapa dos municípios do Rio Grande do Sul'}>{shapes.map(shape=>{const row=active.get(shape.city);const selectable=Boolean(row);return <path key={shape.city} d={shape.path} className={`municipality ${selectable?'has-data':''} ${selectedCity===shape.city?'selected':''}`} onClick={()=>selectable&&select(shape.city)}><title>{row?.name??'Município sem dados neste recorte'}</title></path>})}</svg><div className="map-legend"><span><i className="active"/> Dado disponível</span><span><i className="selected"/> Selecionado</span><span><i/> Sem dado no recorte</span></div></div>
 </section>;
}
function CourseAnalysis({course,rows,iesRows,history,location,onNavigate}:{course:string;rows:CensoRow[];iesRows:CensoRow[];history:{ano:string;matriculas:number;concluintes:number}[];location:string;onNavigate:(page:Page)=>void}) {
 const total=(key:keyof CensoRow)=>rows.reduce((sum,row)=>sum+(Number(row[key])||0),0);
 const byMode=['Presencial','EaD'].map(modalidade=>{
   const items=rows.filter(row=>row.modalidade===modalidade);
   return {modalidade,ofertas:items.reduce((n,r)=>n+r.ofertas,0),vagas:items.reduce((n,r)=>n+r.vagas,0),ingressantes:items.reduce((n,r)=>n+r.ingressantes,0),matriculas:items.reduce((n,r)=>n+r.matriculas,0),concluintes:items.reduce((n,r)=>n+r.concluintes,0)};
 });
 return <><div className="cards course-cards">{([['ofertas','Ofertas','⌘'],['vagas','Vagas','◫'],['ingressantes','Ingressantes','↗'],['matriculas','Matrículas','◉'],['concluintes','Concluintes','✓']] as [keyof CensoRow,string,string][]).map(([key,label,glyph])=><div className="panel metric-card course-metric" key={String(key)}><span className="metric-glyph">{glyph}</span><span>{label}</span><strong>{format(total(key))}</strong><small>Censo 2023 · RS</small></div>)}</div>
 <section className="panel chart-panel"><div className="chart-heading"><div><p className="section-kicker">PERFIL DA OFERTA · {location}</p><h2>{course}: presencial e EaD</h2></div><p>O gráfico compara oferta e permanência no mesmo curso. Modalidade não mede qualidade nem empregabilidade por si só.</p></div><ResponsiveContainer width="100%" height={300}><BarChart data={byMode}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="modalidade"/><YAxis/><Tooltip formatter={(v:number)=>format(v)}/><Legend/><Bar dataKey="matriculas" name="Matrículas" fill="#167b77" radius={[5,5,0,0]}/><Bar dataKey="concluintes" name="Concluintes" fill="#ec8838" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></section>
 <section className="panel chart-panel historical-panel"><div className="chart-heading"><div><p className="section-kicker">SÉRIE HISTÓRICA DO AMBIENTE</p><h2>Evolução de matrículas e concluintes por área</h2></div><p>2020–2025 é uma série demonstrativa agregada por área, não uma série histórica oficial do curso. O Censo incorporado neste módulo é de 2023.</p></div><ResponsiveContainer width="100%" height={270}><ComposedChart data={history}><defs><linearGradient id="historicalArea" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#2a9d8f" stopOpacity=".35"/><stop offset="100%" stopColor="#2a9d8f" stopOpacity=".03"/></linearGradient></defs><CartesianGrid stroke="#dce8e8" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="ano"/><YAxis/><Tooltip formatter={(v:number)=>format(v)}/><Legend/><Area type="monotone" dataKey="matriculas" name="Matrículas" fill="url(#historicalArea)" stroke="#167b77" strokeWidth={2.5}/><Line type="monotone" dataKey="concluintes" name="Concluintes" stroke="#ec8838" strokeWidth={2.5} dot={{r:3}}/></ComposedChart></ResponsiveContainer></section>
 <section className="decision-bridge"><div><span>PRÓXIMO PASSO</span><strong>Confronte a oferta com a capacidade de absorção territorial.</strong><p>Use o recorte de curso como evidência de portfólio e o mercado de trabalho como sinal complementar.</p></div><div><button className="secondary-action" onClick={()=>onNavigate('Mercado de trabalho')}>Ver sinal de trabalho</button><button className="action" onClick={()=>onNavigate('Leitura assistida')}>Ler hipótese integrada</button></div></section>
 <section className="panel"><p className="section-kicker">IES COM MAIOR VOLUME NO RECORTE · {location}</p><h2>Instituições e modalidades</h2><div className="overflow-x-auto"><table><thead><tr><th>IES</th><th>Modalidade</th><th>Ofertas</th><th>Matrículas</th><th>Ingressantes</th><th>Concluintes</th></tr></thead><tbody>{iesRows.map((r,i)=><tr key={`${r.ies}-${r.modalidade}-${i}`}><th>{r.ies}</th><td>{r.modalidade}</td><td>{format(r.ofertas)}</td><td>{format(r.matriculas)}</td><td>{format(r.ingressantes)}</td><td>{format(r.concluintes)}</td></tr>)}</tbody></table></div></section></>;
}
function CourseSnapshot({course,rows,location}:{course:string;rows:CensoRow[];location:string}) {
 const total=(key:keyof CensoRow)=>rows.reduce((sum,row)=>sum+(Number(row[key])||0),0);
 const indicators=[['Ofertas',total('ofertas')],['Vagas',total('vagas')],['Ingressantes',total('ingressantes')],['Matrículas',total('matriculas')],['Concluintes',total('concluintes')]];
 return <section className="panel course-snapshot"><div><p className="section-kicker">RECORTE OFICIAL DO CURSO · CENSO 2023</p><h2>{course}</h2><p>Oferta observada em <b>{location}</b>. Estes indicadores reagem ao curso e ao município selecionados.</p></div><div className="course-snapshot-metrics">{indicators.map(([label,value])=><div key={label}><span>{label}</span><strong>{format(Number(value))}</strong></div>)}</div></section>;
}
function CourseTerritoryPanel({course,rows,location}:{course:string;rows:CensoTerritoryRow[];location:string}) {
 if(!rows.length) return <section className="panel"><p className="section-kicker">CENSO 2023 · RECORTE POR MUNICÍPIO</p><h2>Sem oferta registrada para este curso no recorte selecionado</h2><p>Altere o município ou escolha outro curso para consultar o registro oficial.</p></section>;
 return <><section className="panel chart-panel"><div className="chart-heading"><div><p className="section-kicker">CENSO 2023 · OFERTA POR MUNICÍPIO</p><h2>{course}: ofertas no recorte</h2></div><p>Fonte oficial no grão curso/município/modalidade. Recorte atual: {location}.</p></div><ResponsiveContainer width="100%" height={300}><BarChart data={rows}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis allowDecimals={false}/><Tooltip formatter={(value:number)=>format(value)}/><Bar dataKey="ofertas" name="Ofertas" fill="#167b77" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer></section><section className="panel"><p className="section-kicker">CENSO 2023 · DETALHE DO RECORTE</p><h2>Oferta e permanência por município</h2><div className="overflow-x-auto"><table><thead><tr><th>Município</th><th>Ofertas</th><th>Vagas</th><th>Ingressantes</th><th>Matrículas</th><th>Concluintes</th></tr></thead><tbody>{rows.map(row=><tr key={row.city}><th>{row.name}</th><td>{format(row.ofertas)}</td><td>{format(row.vagas)}</td><td>{format(row.ingressantes)}</td><td>{format(row.matriculas)}</td><td>{format(row.concluintes)}</td></tr>)}</tbody></table></div></section></>;
}
function OpportunityPanel({rows,weights,onNavigate}:{rows:Row[];weights:Weights;onNavigate:(page:Page)=>void}) {
 const leader=rows[0]; const shortlist=rows.slice(0,6);
 if(!leader) return null;
 const signals=[['Público jovem',leader.audience,weights.audience,'#377f9c'],['Contratação formal',leader.hiring,weights.hiring,'#ed8b3a'],['Oferta baixa',leader.supply,weights.supply,'#5f9e78']] as const;
 return <><section className="opportunity-hero"><div><p className="section-kicker">LEITURA DO CENÁRIO</p><span className="opportunity-rank">1</span><h2>{leader.name} lidera a priorização</h2><p>Score <b>{format(leader.score)}</b> no recorte atual. O resultado sinaliza onde investigar primeiro, não autoriza uma abertura de curso isoladamente.</p></div><div className="opportunity-score"><span>Score composto</span><strong>{format(leader.score)}</strong><small>em 100 pontos</small></div></section>
 <section className="opportunity-layout"><article className="panel factor-panel"><p className="section-kicker">O QUE EXPLICA A POSIÇÃO</p><h2>Decomposição do líder</h2>{signals.map(([label,value,weight,color])=><div className="factor" key={label}><div><span>{label}</span><b>{format(value)} <small>· peso {weight}%</small></b></div><div className="factor-track"><i style={{width:`${value}%`,background:color}}/></div></div>)}<p className="formula-note">As barras representam os sinais normalizados; o peso configurado no simulador determina a contribuição relativa para o score.</p></article>
 <article className="panel shortlist-panel"><p className="section-kicker">PRIORIDADES DO RECORTE</p><h2>Ranking comparável</h2>{shortlist.map((row,index)=><div className="rank-row" key={row.city}><span>{index+1}</span><b>{row.name}</b><div><i style={{width:`${row.score}%`}}/></div><strong>{format(row.score)}</strong></div>)}<button className="secondary-action" onClick={()=>onNavigate('Comparador')}>Comparar territórios</button></article></section>
 <section className="decision-bridge"><div><span>3</span><strong>Transforme o ranking em uma hipótese documentada.</strong><p>Confronte concorrência, demanda interna e viabilidade pedagógica antes de recomendar uma ação.</p></div><div><button className="secondary-action" onClick={()=>onNavigate('Mercado educacional')}>Ver oferta educacional</button><button className="action" onClick={()=>onNavigate('Meus estudos')}>Registrar estudo</button></div></section></>;
}
function LabourPanel({rows,course,cine,onNavigate}:{rows:Row[];course:string;cine:string;onNavigate:(page:Page)=>void}) {
 const ordered=[...rows].sort((a,b)=>b.jobs-a.jobs); const total=rows.reduce((n,r)=>n+r.jobs,0); const balance=rows.reduce((n,r)=>n+r.balance,0); const leader=ordered[0];
 const profile=courseSectorProfile(course,cine);
 if(!leader) return null;
 return <><section className="labour-summary"><div><span>VÍNCULOS FORMAIS</span><strong>{format(total)}</strong><small>estoque setorial no recorte</small></div><div><span>ADMISSÕES</span><strong className="positive">{format(rows.reduce((n,r)=>n+r.hires,0))}</strong><small>entradas no período</small></div><div><span>DESLIGAMENTOS</span><strong className="negative">{format(rows.reduce((n,r)=>n+r.exits,0))}</strong><small>saídas no período</small></div></section><section className="opportunity-layout"><article className="panel sector-activities"><p className="section-kicker">ATIVIDADES ECONÔMICAS ASSOCIADAS</p><h2>Setores de atuação de {course||'curso selecionado'}</h2><p className="context-note">Estabelecimentos e CNAEs prioritários para investigar a inserção profissional.</p><div className="activity-list">{profile.cnaes.map((code,index)=>{const [cnae,name]=code.split(' · ');return <div className="activity-row" key={code}><span>{index+1}</span><div><b>{name||code}</b>{name&&<small>CNAE {cnae}</small>}</div></div>})}</div><p className="formula-note">A relação curso–atividade é uma hipótese de aderência. Não identifica individualmente onde os egressos trabalham.</p></article><article className="panel movement-panel"><p className="section-kicker">MOVIMENTAÇÃO DO EMPREGO</p><h2>Admissões × desligamentos</h2><p className="context-note">Saldo do recorte: <b className={balance>=0?'positive':'negative'}>{balance>=0?'+':''}{format(balance)}</b>.</p>{ordered.slice(0,6).map(row=>{const scale=Math.max(row.hires,row.exits,1);return <div className="movement-row" key={row.city}><b>{row.name}</b><div><span className="hire" style={{width:`${row.hires/scale*100}%`}}>Admissões {format(row.hires)}</span><span className="exit" style={{width:`${row.exits/scale*100}%`}}>Deslig. {format(row.exits)}</span></div></div>})}<button className="secondary-action" onClick={()=>onNavigate('Cursos & IES')}>Confrontar com oferta</button></article></section></>;
}
function ComparisonPanel({subject,reference,course,onNavigate}:{subject?:Row;reference?:Row;course:string;onNavigate:(page:Page)=>void}) {
 if(!subject || !reference || subject.city===reference.city) return <section className="panel comparison-empty"><p className="section-kicker">COMPARAÇÃO GUIADA</p><h2>Escolha dois municípios para construir o contraste.</h2><p>Selecione um município no filtro superior e outro como referência. O painel irá comparar o contexto do curso <b>{course||'selecionado'}</b> pelos mesmos critérios e ano.</p></section>;
 const scoreDelta=subject.score-reference.score;
 const jobsDelta=subject.jobs-reference.jobs;
 const balanceDelta=subject.balance-reference.balance;
 const seatsPerYouth=(row:Row)=>row.youth?row.seats/row.youth*1000:0;
 const primaryWins=['Público jovem','Contratação formal','Oferta relativamente baixa'].filter((_,index)=>[subject.audience,subject.hiring,subject.supply][index]>[reference.audience,reference.hiring,reference.supply][index]);
 const signals=[
  {name:'Público jovem',selecionado:subject.audience,referencia:reference.audience},
  {name:'Contratação formal',selecionado:subject.hiring,referencia:reference.hiring},
  {name:'Oferta relativamente baixa',selecionado:subject.supply,referencia:reference.supply},
  {name:'Score composto',selecionado:subject.score,referencia:reference.score},
 ];
 return <><section className="comparison-hero"><div><p className="section-kicker">LEITURA COMPARATIVA DO RECORTE</p><h2>{subject.name} versus {reference.name}</h2><p>Para <b>{course||'o curso selecionado'}</b>, {scoreDelta===0?'os municípios têm o mesmo score composto.':<><b>{scoreDelta>0?subject.name:reference.name}</b> apresenta score composto {format(Math.abs(scoreDelta))} ponto{Math.abs(scoreDelta)===1?'':'s'} acima.</>} O resultado organiza a investigação; não demonstra demanda nem empregabilidade do curso.</p></div><div className="comparison-score"><span>Diferença de score</span><strong className={scoreDelta>=0?'positive':'negative'}>{scoreDelta>=0?'+':''}{format(scoreDelta)}</strong><small>{subject.name} em relação a {reference.name}</small></div></section><section className="comparison-metrics"><article><span>VAGAS POR MIL JOVENS</span><strong>{format(seatsPerYouth(subject))}</strong><small>{subject.name} · referência: {format(seatsPerYouth(reference))}</small></article><article><span>VÍNCULOS FORMAIS</span><strong>{format(subject.jobs)}</strong><small>{jobsDelta>=0?'+':''}{format(jobsDelta)} em relação à referência</small></article><article><span>SALDO FORMAL</span><strong className={subject.balance>=0?'positive':'negative'}>{subject.balance>=0?'+':''}{format(subject.balance)}</strong><small>{reference.name}: {reference.balance>=0?'+':''}{format(reference.balance)}</small></article><article><span>CRITÉRIOS EM VANTAGEM</span><strong>{primaryWins.length}/3</strong><small>{primaryWins.length?primaryWins.join(' · '):'Nenhum sinal normalizado supera a referência'}</small></article></section><section className="comparison-layout"><article className="panel comparison-chart"><p className="section-kicker">O QUE FORMA O CONTRASTE</p><h2>Sinais normalizados, mesma escala</h2><p className="context-note">Os sinais seguem os pesos definidos em Oportunidades. Eles são comparáveis entre si; os valores absolutos estão nos indicadores acima e na tabela.</p><ResponsiveContainer width="100%" height={270}><BarChart data={signals} layout="vertical" margin={{left:10,right:16}}><CartesianGrid strokeDasharray="3 3" horizontal={false}/><XAxis type="number" domain={[0,100]}/><YAxis type="category" dataKey="name" width={150} tick={{fontSize:11}}/><Tooltip formatter={(value:number)=>format(value)}/><Legend/><Bar dataKey="selecionado" name={subject.name} fill="#167b77" radius={[0,5,5,0]}/><Bar dataKey="referencia" name={reference.name} fill="#ec8838" radius={[0,5,5,0]}/></BarChart></ResponsiveContainer></article><article className="panel comparison-next"><p className="section-kicker">PRÓXIMA PERGUNTA</p><h2>O que validar antes de decidir?</h2><p>{primaryWins.length>=2?`${subject.name} supera ${reference.name} em ${primaryWins.length} dos três sinais. Verifique se a vantagem permanece quando a oferta do curso e os concorrentes locais entram na análise.`:`${reference.name} mantém melhor desempenho em mais sinais normalizados. Investigue se ${subject.name} tem uma oportunidade específica que não aparece no score agregado.`}</p><div className="comparison-callout"><b>Leitura responsável</b><span>O saldo e os vínculos refletem um proxy setorial-territorial; não são uma taxa de emprego de formados em {course||'um curso'}.</span></div><button className="secondary-action" onClick={()=>onNavigate('Mercado educacional')}>Ver oferta do curso</button><button className="action" onClick={()=>onNavigate('Mercado de trabalho')}>Ver sinal de trabalho</button></article></section></>;
}
function App() {
 const [page,setPage]=useState<Page>(pages[0]);
 const [filters,setFilters]=useState<Filters>(initial);
 const [cities,setCities]=useState<{city:number;name:string}[]>([]);
 const [areas,setAreas]=useState<{area:number;label:string}[]>([]);
 const [years,setYears]=useState<number[]>([]);
 const [catalog,setCatalog]=useState<Catalog[]>([]);
 const [result,setResult]=useState<{key:string;rows:Row[]}>({key:'',rows:[]});
 const [error,setError]=useState('');
 const [baseline,setBaseline]=useState(0);
 const [comparison,setComparison]=useState<Row[]>([]);
 const [title,setTitle]=useState('');
 const [note,setNote]=useState('');
 const [recommendation,setRecommendation]=useState('');
 const [decisionType,setDecisionType]=useState<DecisionType>('Abertura de curso');
 const [hypothesis,setHypothesis]=useState('');
 const [weights,setWeights]=useState<Weights>(fallbackWeights);
 const [selected,setSelected]=useState<string|null>(null);
 const [message,setMessage]=useState('');
 const [censoSummary,setCensoSummary]=useState<CensoRow[]>([]);
 const [censoCourses,setCensoCourses]=useState<string[]>([]);
 const [courseMeta,setCourseMeta]=useState<CourseMeta[]>([]);
 const [course,setCourse]=useState('');
 const [censoIes,setCensoIes]=useState<CensoRow[]>([]);
 const [censoTerritory,setCensoTerritory]=useState<CensoTerritoryRow[]>([]);
 const [mapShapes,setMapShapes]=useState<MapShape[]>([]);
 const [studies,setStudies]=useState<Study[]>(()=>{
   try { const saved=JSON.parse(localStorage.getItem(storageKey)??'[]'); return Array.isArray(saved)?saved:[]; }
   catch { return []; }
 });
 useEffect(()=>{
   database().then(db=>setCatalog(db.catalog)).then(async()=>{
     setCities(await query('SELECT city,name FROM dim_municipio ORDER BY name'));
     setAreas(await query('SELECT area,label FROM dim_area_formacao ORDER BY label'));
     setYears((await query<{year:number}>('SELECT year FROM dim_tempo ORDER BY year DESC')).map(r=>r.year));
     const courseRows=await query<CourseMeta>(`SELECT curso, any_value(area_cine) area_cine FROM censo_es_cursos_ies_2023_rs GROUP BY curso ORDER BY sum(matriculas) DESC`);
     setCourseMeta(courseRows); setCensoCourses(courseRows.map(r=>r.curso)); setCourse(courseRows[0]?.curso??''); setFilters(current=>({...current,area:areaFromCine(courseRows[0]?.area_cine??'')}));
     const mapResponse=await fetch('/data/rs-municipios.svg.json'); if(!mapResponse.ok) throw Error('Malha municipal indisponível.'); setMapShapes(await mapResponse.json());
   }).catch(e=>setError(String(e)));
 },[]);
 useEffect(()=>{ if(!course) return; let active=true; setCensoSummary([]); setCensoIes([]); setCensoTerritory([]);
   (async()=>{try {
     const summary=await query<CensoRow>(`SELECT curso, modalidade, sum(ofertas) ofertas, sum(vagas) vagas, sum(ingressantes) ingressantes, sum(matriculas) matriculas, sum(concluintes) concluintes FROM censo_es_cursos_ies_2023_rs WHERE curso=? AND (?=0 OR cod_municipio=?) GROUP BY curso, modalidade ORDER BY matriculas DESC`,course,filters.city,filters.city);
     const ies=await query<CensoRow>(`SELECT ies, modalidade, sum(ofertas) ofertas, sum(vagas) vagas, sum(ingressantes) ingressantes, sum(matriculas) matriculas, sum(concluintes) concluintes FROM censo_es_cursos_ies_2023_rs WHERE curso=? AND (?=0 OR cod_municipio=?) GROUP BY ies, modalidade ORDER BY matriculas DESC LIMIT 15`,course,filters.city,filters.city);
     const territory=await query<CensoTerritoryRow>(`SELECT cod_municipio city, municipio name, sum(ofertas) ofertas, sum(vagas) vagas, sum(ingressantes) ingressantes, sum(matriculas) matriculas, sum(concluintes) concluintes FROM censo_es_cursos_ies_2023_rs WHERE curso=? AND (?=0 OR cod_municipio=?) GROUP BY cod_municipio, municipio ORDER BY matriculas DESC`,course,filters.city,filters.city);
     if(active){setCensoSummary(summary);setCensoIes(ies);setCensoTerritory(territory);}
   } catch(e) {if(active) setError(String(e));}})(); return ()=>{active=false;}; },[course,filters.city]);
 const key=JSON.stringify(filters);
 useEffect(()=>{
   let active=true;
   Promise.all([query<Row>(analytics,filters.area,filters.year,filters.city,filters.city),
     baseline?query<Row>(analytics,filters.area,filters.year,baseline,baseline):Promise.resolve([])])
     .then(([rows,other])=>{if(active){setResult({key,rows});setComparison(other.filter(r=>r.year===filters.year));}})
     .catch(e=>{if(active)setError(String(e));});
   return ()=>{active=false;};
 },[key,baseline,filters]);
 const latest=result.key===key?result.rows.filter(r=>r.year===filters.year):[];
 const weightTotal=weights.audience+weights.hiring+weights.supply;
 const applyScore=(row:Row):Row=>({...row,score:weightTotal>0?Math.round(((row.audience*weights.audience+row.hiring*weights.hiring+row.supply*weights.supply)/weightTotal)*100)/100:0});
 const weightedLatest=latest.map(applyScore);
 const ranked=[...weightedLatest].sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name,'pt-BR'));
 const leading=ranked[0];
 const selectedCourseMeta=courseMeta.find(item=>item.curso===course);
 const selectedCityName=cities.find(item=>item.city===filters.city)?.name;
 const censoLocation=selectedCityName??'Rio Grande do Sul';
 const censoMatriculas=censoSummary.reduce((sum,row)=>sum+row.matriculas,0);
 const filteredCourseMeta=courseMeta.filter(item=>filters.area===0||areaFromCine(item.area_cine)===filters.area);
 const visibleCourseMeta=filteredCourseMeta.length?filteredCourseMeta:courseMeta;
 const activeFilterFields=filterFieldsByPage[page];
 const hasActiveWeight=weightTotal>0;
 const fields=metrics[page];
 const study=studies.find(s=>s.id===selected);
 const savedWeights=study?.weights??fallbackWeights;
 const selectArea=(area:number)=>{
   const options=courseMeta.filter(item=>area===0||areaFromCine(item.area_cine)===area);
   const nextCourse=options.some(item=>item.curso===course)?course:options[0]?.curso??course;
   setFilters({...filters,area}); setCourse(nextCourse);
 };
 const selectCourse=(next:string)=>{
   const meta=courseMeta.find(item=>item.curso===next);
   setCourse(next); setFilters({...filters,area:areaFromCine(meta?.area_cine??'')});
 };
 function save() {
   if(!hasActiveWeight){setMessage('Defina pelo menos um critério com peso maior que 0% antes de salvar o estudo.');return;}
   const entry:Study={id:crypto.randomUUID(),title:title.trim(),decisionType,hypothesis,note,recommendation,filters:{...filters},weights:{...weights},rows:ranked};
   try {
     const next=[entry,...studies]; localStorage.setItem(storageKey,JSON.stringify(next));
     setStudies(next);setSelected(entry.id);setTitle('');setHypothesis('');setNote('');setRecommendation('');setMessage('Estudo salvo neste navegador.');
   } catch {setMessage('O navegador não conseguiu salvar o estudo.');}
 }
 const chartField = fields[0];
 const chart = page==='Visão geral'
   ? years.filter(y=>y<=filters.year).slice().reverse().map(y=>({name:String(y),enroll:result.key===key?result.rows.filter(r=>r.year===y).reduce((sum,r)=>sum+r.enroll,0):0,balance:result.key===key?result.rows.filter(r=>r.year===y).reduce((sum,r)=>sum+r.balance,0):0}))
   : ranked.map(r=>({name:r.name,value:r[chartField]}));
 const educationHistory=years.slice().reverse().map(year=>{
   const rows=result.key===key?result.rows.filter(r=>r.year===year):[];
   return {ano:String(year),matriculas:rows.reduce((sum,r)=>sum+r.enroll,0),concluintes:rows.reduce((sum,r)=>sum+r.graduates,0)};
 });
 const display = page==='Comparador'
   ? [...weightedLatest,...comparison.filter(r=>!latest.some(x=>x.city===r.city)).map(applyScore)] : page==='Oportunidades'?ranked:latest;
 const comparisonSubject=filters.city?weightedLatest.find(row=>row.city===filters.city):undefined;
 const comparisonReference=comparison.map(applyScore).find(row=>row.city===baseline);
 const moveTo=(target:Page)=>{setPage(target);window.scrollTo({top:0,behavior:'smooth'});};
 return <div className="shell">
   <aside className="navigation"><div className="brand">Explore<span>Edu</span><small>DATA INTELLIGENCE</small></div>
   <nav aria-label="Módulos">{pages.map(p=><button key={p} aria-current={p===page?'page':undefined} onClick={()=>setPage(p)}>{p}</button>)}</nav></aside>
   <main><header><div><h1>{page}</h1><p>Rio Grande do Sul · ambiente analítico</p></div><div className="analyst"><b>CF</b><span>Analista demonstrativo</span></div></header>
   {error&&<p role="alert" className="panel">{error}</p>}
   {activeFilterFields.length>0&&<section className={`filters panel filter-count-${activeFilterFields.length}`} aria-label="Filtros da análise">
    {activeFilterFields.includes('year')&&<label>Ano<select value={filters.year} onChange={e=>setFilters({...filters,year:+e.target.value})}>{(years.length?years:[initial.year]).map(y=><option key={y}>{y}</option>)}</select></label>}
    {activeFilterFields.includes('city')&&<label>Município<select value={filters.city} onChange={e=>setFilters({...filters,city:+e.target.value})}><option value={0}>Todos do recorte</option>{cities.map(c=><option key={c.city} value={c.city}>{c.name}</option>)}</select></label>}
    {activeFilterFields.includes('area')&&<label>Área de formação<select value={filters.area} onChange={e=>selectArea(+e.target.value)}><option value={0}>Todas</option>{areas.map(a=><option key={a.area} value={a.area}>{a.label}</option>)}</select></label>}
    {activeFilterFields.includes('course')&&<label>Curso (Censo 2023)<select value={course} onChange={e=>selectCourse(e.target.value)}>{visibleCourseMeta.map(item=><option key={item.curso}>{item.curso}</option>)}</select></label>}
   </section>}
   {page!=='Catálogo'&&<p className="data-disclaimer">Recorte ativo: {filters.year} · {selectedCityName??'Todos os municípios'} · {areas.find(a=>a.area===filters.area)?.label??'Todas as áreas'} · {course||'Carregando curso'}. Território e trabalho: dados sintéticos 2020–2025. Censo: {censoMatriculas.toLocaleString('pt-BR')} matrículas de {course||'curso selecionado'} em {censoLocation}, no retrato oficial de 2023.</p>}
   {page!=='Catálogo'&&course&&<CourseSnapshot course={course} rows={censoSummary} location={censoLocation}/>} 
   {page==='Demografia'&&<p className="context-note">O perfil demográfico é municipal e independe da área selecionada.</p>}
   {page==='Mercado de trabalho'&&<p className="context-note">Correspondência experimental: Tecnologia → TI, Saúde → serviços de saúde, Gestão → administração, Engenharias → indústria.</p>}
   {page==='Mercado educacional'&&<p className="context-note">Instituições por área representam presenças institucionais. Uma instituição pode participar de mais de uma área.</p>}
   {page==='Mercado educacional'&&<section className="page-bridge"><span>1</span><div><b>Da visão territorial para o portfólio</b><p>Depois de identificar a concentração de oferta, investigue cursos e IES para entender modalidade, matrículas e presença competitiva.</p></div><button className="secondary-action" onClick={()=>moveTo('Cursos & IES')}>Abrir Cursos & IES</button></section>}
   {page==='Mercado educacional'&&<CourseTerritoryPanel course={course} rows={censoTerritory} location={censoLocation}/>} 
   {page==='Mercado de trabalho'&&<section className="page-bridge"><span>2</span><div><b>Emprego setorial associado ao curso</b><p>O painel mostra onde o setor associado ao curso concentra vínculos e como evoluem admissões e desligamentos. Não identifica o emprego individual dos formados.</p></div><button className="secondary-action" onClick={()=>moveTo('Meus estudos')}>Registrar hipótese</button></section>}
   {page==='Mercado de trabalho'&&<LabourPanel rows={latest} course={course} cine={selectedCourseMeta?.area_cine??''} onNavigate={moveTo}/>} 
   {page==='Cursos & IES'&&<>
    <section className="panel course-filter"><div><p className="section-kicker">CENSO DA EDUCAÇÃO SUPERIOR 2023 · INEP</p><h2>Oferta, IES e modalidade por curso</h2><p>Recorte oficial do Rio Grande do Sul, no grão curso/IES/município de oferta/modalidade. A área selecionada no filtro superior limita a lista de cursos.</p></div><label>Curso de graduação<select value={course} onChange={e=>selectCourse(e.target.value)}>{visibleCourseMeta.map(item=><option key={item.curso}>{item.curso}</option>)}</select></label></section>
    {course&&<CourseAnalysis course={course} rows={censoSummary.filter(r=>r.curso===course)} iesRows={censoIes} history={educationHistory} location={censoLocation} onNavigate={moveTo}/>} 
   </>}
   {page==='Leitura assistida'&&<section className="panel assisted-reading"><p className="section-kicker">LEITURA ASSISTIDA POR REGRAS EXPLÍCITAS</p><h2>Hipóteses para priorizar investigação, não uma recomendação automática</h2><p>Esta função não é IA generativa. Ela combina o recorte oficial do Censo com os indicadores sintéticos territoriais e mostra a regra aplicada, para que a análise seja revisável.</p>
      <div className="assisted-grid"><article><span>OFERTA DO CURSO</span><strong>{course||'Carregando curso'}</strong><p>{course&&censoSummary.filter(r=>r.curso===course).reduce((n,r)=>n+r.matriculas,0).toLocaleString('pt-BR')} matrículas no RS em 2023. Compare a composição EaD/presencial antes de inferir demanda.</p></article><article><span>SINAL TERRITORIAL</span><strong>{leading?.name??'Sem recorte'}</strong><p>{leading?`Lidera o cenário sintético por público, contratação e baixa oferta, com score ${format(leading.score)}.`:'Ajuste o recorte territorial.'}</p></article><article><span>REGRA DE CAUTELA</span><strong>Empregabilidade é proxy</strong><p>O Censo não mede colocação de egressos. O indicador de trabalho é sinal setorial-territorial, não taxa de emprego do curso.</p></article></div>
      <p className="formula-note">Regra: priorizar validação quando há base de matrículas no Censo e sinal territorial favorável; confirmar com captação interna, concorrência, preço e viabilidade acadêmica.</p></section>}
   {page==='Oportunidades'&&<section className="panel scenario-panel"><p className="section-kicker">SIMULADOR DE CENÁRIO</p><h2>Defina o que pesa para esta decisão</h2>
    <p>Os pesos não criam uma verdade automática: explicitam o critério de priorização e recalculam o ranking do recorte atual.</p>
    <div className="weight-controls">{([['audience','Público jovem'],['hiring','Contratação formal'],['supply','Oferta relativamente baixa']] as [keyof Weights,string][]).map(([key,label])=><label key={key}>{label}<output>{weights[key]}%</output><input type="range" min="0" max="100" value={weights[key]} onChange={e=>setWeights({...weights,[key]:+e.target.value})}/></label>)}</div>
    <p className="formula-note">Público jovem considera a proporção de 18 a 24 anos; contratação considera admissões por vínculo; oferta baixa compara vagas com o público elegível. O score é normalizado pelos pesos ativos ({weightTotal}%).</p>
    {!hasActiveWeight&&<p className="validation-message" role="alert">Selecione pelo menos um critério acima de 0%. Sem peso ativo, não há score válido e o registro de estudo fica bloqueado.</p>}
    <p className="context-note">Use o ranking para priorizar hipóteses. Oferta baixa também pode refletir demanda insuficiente; valide com fontes internas, concorrência e viabilidade pedagógica.</p></section>}
   {page==='Oportunidades'&&<OpportunityPanel rows={ranked} weights={weights} onNavigate={moveTo}/>} 
   {page==='Comparador'&&<section className="panel comparison-selector"><p className="section-kicker">1. DEFINA O CONTRASTE</p><label>Município de referência<select value={baseline} onChange={e=>setBaseline(+e.target.value)}><option value={0}>Selecione</option>{cities.filter(c=>c.city!==filters.city).map(c=><option key={c.city} value={c.city}>{c.name}</option>)}</select></label>
   <p>O primeiro município vem do filtro superior. A referência usa o mesmo ano, área e curso selecionado para manter a comparação consistente.</p></section>}
   {page==='Comparador'&&<ComparisonPanel subject={comparisonSubject} reference={comparisonReference} course={course} onNavigate={moveTo}/>} 
   {page==='Visão geral'&&latest.length>0&&<>
     <section className="hero-story panel"><div className="hero-copy"><p className="section-kicker">INTELIGÊNCIA PARA PORTFÓLIO EDUCACIONAL</p><h2>Decida onde investigar antes de decidir onde ofertar.</h2><p>O ExploreEdu conecta território, oferta educacional e mercado de trabalho para transformar sinais dispersos em hipóteses comparáveis.</p><button className="hero-action" onClick={()=>moveTo('Oportunidades')}>Ver oportunidades</button></div><img src="/exploreedu-storytelling-hero.png" alt="Ilustração editorial de educação, território e análise de dados"/></section>
     <section className="journey panel"><div className="journey-heading"><div><p className="section-kicker">JORNADA DE INVESTIGAÇÃO</p><h2>Da demanda à decisão, com evidências rastreáveis.</h2></div><button className="secondary-action" onClick={()=>moveTo('Meus estudos')}>Iniciar análise</button></div>
       <div className="journey-steps">{[
         ['Definir a necessidade','Meus estudos'],['Selecionar evidências','Catálogo'],['Investigar o território','Visão geral'],['Validar e comparar','Comparador'],['Analisar oportunidades','Oportunidades'],['Construir recomendação','Meus estudos'],['Apresentar a decisão','Meus estudos']
       ].map(([label,target],i)=><button key={label} onClick={()=>moveTo(target as Page)}><b>{i+1}</b><span>{label}</span></button>)}</div>
       <p>Combine educação, demografia e trabalho, verifique a comparabilidade e registre a conclusão antes de comunicar uma recomendação.</p>
     </section>
     <div className="cards">{(['population','youth','institutions','courses','enroll','balance'] as Metric[]).map(k=><div className="panel metric-card" key={k}><span>{labels[k]}</span><strong>{format(latest.reduce((sum,r)=>sum+r[k],0))}</strong>{k==='youth'&&<small>público elegível</small>}</div>)}</div>
     {leading&&<section className="narrative-insight"><span>LEITURA DO RECORTE</span><strong>{leading.name}</strong> lidera o ranking experimental com score {format(leading.score)}. O resultado é um ponto de partida: compare oferta, contratações e público antes de registrar uma recomendação.</section>}
     <MapPanel rows={latest} shapes={mapShapes} selectedCity={filters.city} select={city=>setFilters({...filters,city})}/></>}
   {page==='Catálogo'&&<><section className="panel"><h2>Origem e granularidade</h2><p>Versão sintética 2020–2025. Educação é inspirada no INEP, demografia no IBGE, estoque formal na RAIS e movimentações no Novo CAGED. Demografia tem uma linha por município e ano. As demais tabelas fato incluem área. Códigos e posições municipais são referências geográficas.</p><p>Saldo = admissões − desligamentos. Remuneração é ponderada pelos vínculos. Estoques se referem ao ano selecionado. Renda mensal representa o perfil de cada município. As regras do score estão em Oportunidades.</p></section>
     {catalog.map(c=><section className="panel" key={c.name}><h2>{c.name}</h2><p>{c.rows} registros · {c.columns.join(', ')}</p></section>)}</>}
   {page==='Meus estudos'&&<><section className="panel no-print study-form"><p className="section-kicker">DECISÃO RASTREÁVEL</p><h2>Registrar análise</h2><p>Documente o recorte, a hipótese, os critérios e a recomendação. O estudo permanece neste navegador.</p><label>Tipo de decisão<select value={decisionType} onChange={e=>setDecisionType(e.target.value as DecisionType)}>{(['Abertura de curso','Expansão territorial','Manutenção de portfólio','Atualização de curso'] as DecisionType[]).map(t=><option key={t}>{t}</option>)}</select></label><label>Título do estudo<input placeholder="Ex.: Potencial de Tecnologia em Caxias do Sul" value={title} onChange={e=>setTitle(e.target.value)}/></label>
     <label>Hipótese a validar<input placeholder="Ex.: Há potencial para expandir a oferta de Tecnologia no município" value={hypothesis} onChange={e=>setHypothesis(e.target.value)}/></label>
     <label>Evidências e ressalvas<textarea placeholder="Quais sinais sustentam a análise? Há limitações de período, fonte ou comparabilidade?" value={note} onChange={e=>setNote(e.target.value)}/></label>
     <label>Recomendação para avaliação<input placeholder="Ex.: Validar demanda com dados internos antes de propor expansão" value={recommendation} onChange={e=>setRecommendation(e.target.value)}/></label>
     {!hasActiveWeight&&<p className="validation-message" role="alert">O estudo não pode ser salvo porque os três critérios de Oportunidades estão em 0%. Retorne ao simulador e ative pelo menos um peso.</p>}<div className="study-actions"><button className="secondary-action" type="button" disabled={!leading} onClick={()=>leading&&setRecommendation(`Priorizar a validação da hipótese em ${leading.name}, que lidera o cenário atual com score ${format(leading.score)}. Antes de decidir, confirmar demanda interna, concorrência e viabilidade pedagógica.`)}>Sugerir próximo passo</button><button className="action" disabled={!title.trim()||!hypothesis.trim()||!latest.length||!hasActiveWeight} onClick={save}>Salvar recorte atual</button></div> <span role="status">{message}</span>
     <label>Estudos salvos<select value={selected??''} onChange={e=>setSelected(e.target.value||null)}><option value="">Selecione</option>{studies.map(s=><option key={s.id} value={s.id}>{s.title}</option>)}</select></label></section>
     {study&&<article className="panel print-target study-result"><p className="section-kicker">SÍNTESE PARA DECISÃO</p><h2>{study.title}</h2><p><b>{study.decisionType??'Estudo exploratório'}</b> · Dados sintéticos · {study.filters.year} · {areas.find(a=>a.area===study.filters.area)?.label??'Todas as áreas'}</p><h3>Hipótese</h3><p>{study.hypothesis??'Não informada.'}</p><h3>Critérios simulados</h3><p>Público jovem: {savedWeights.audience}% · Contratação: {savedWeights.hiring}% · Oferta baixa: {savedWeights.supply}%.</p><h3>Evidências e ressalvas</h3><p className="whitespace-pre-wrap">{study.note||'Não informadas.'}</p><h3>Recomendação</h3><p className="recommendation">{study.recommendation||'A recomendação ainda deve ser registrada pelo analista.'}</p>
       <div className="buttons no-print"><button className="action" onClick={()=>exportStudy(study)}>Exportar CSV</button><button className="action" onClick={()=>window.print()}>Imprimir / PDF</button></div><Table rows={study.rows} fields={fields}/></article>}</>}
   {!error&&!latest.length&&!['Catálogo','Cursos & IES','Leitura assistida'].includes(page)&&<p role="status">{result.key===key?'Sem dados no recorte.':'Carregando os dados analíticos…'}</p>}
   {display.length>0&&!['Catálogo','Meus estudos','Cursos & IES','Leitura assistida','Oportunidades','Mercado educacional','Mercado de trabalho'].includes(page)&&<>
     {page!=='Comparador'&&<section className="panel chart-panel"><div className="chart-heading"><div><p className="section-kicker">SINAL TEMPORAL</p><h2>{page==='Visão geral'?'Matrículas e saldo formal ao longo do tempo':labels[chartField]}</h2></div><p>{page==='Visão geral'?'A leitura conjunta evita tratar matrícula ou empregabilidade como evidência isolada.':'Compare os municípios no mesmo recorte antes de concluir.'}</p></div>
       {page==='Visão geral'?<ResponsiveContainer width="100%" height={310}><ComposedChart data={chart}><defs><linearGradient id="enrollArea" x1="0" y1="0" x2="0" y2="1"><stop offset="5%" stopColor="#2a9d8f" stopOpacity={.32}/><stop offset="95%" stopColor="#2a9d8f" stopOpacity={.02}/></linearGradient></defs><CartesianGrid stroke="#dce8e8" strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" tick={{fontSize:12}}/><YAxis yAxisId="left" tickFormatter={format}/><YAxis yAxisId="right" orientation="right" tickFormatter={format}/><Tooltip formatter={(value:number,name:string)=>[format(value),name==='enroll'?'Matrículas':'Saldo formal']}/><Legend formatter={(v)=>v==='enroll'?'Matrículas':'Saldo formal'}/><Area yAxisId="left" type="monotone" dataKey="enroll" name="enroll" fill="url(#enrollArea)" stroke="#167b77" strokeWidth={2.5}/><Line yAxisId="right" type="monotone" dataKey="balance" name="balance" stroke="#ec8838" strokeWidth={2.5} dot={{r:3}}/></ComposedChart></ResponsiveContainer>:<ResponsiveContainer width="100%" height={280}><BarChart data={chart}><CartesianGrid strokeDasharray="3 3" vertical={false}/><XAxis dataKey="name" tick={{fontSize:11}}/><YAxis/><Tooltip formatter={(value:number)=>format(value)}/><Bar dataKey="value" name={labels[chartField]} fill="#167b77" radius={[5,5,0,0]}/></BarChart></ResponsiveContainer>}
     </section>}
     <section className="panel"><h2>{page==='Oportunidades'?'Ranking territorial':'Indicadores por município'}</h2><Table rows={display} fields={fields}/></section>
   </>}
   </main>
 </div>;
}
createRoot(document.getElementById('root')!).render(<App/>);
