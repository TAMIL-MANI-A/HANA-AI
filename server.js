const express=require('express'),path=require('path'),fs=require('fs');
const E=process.env,app=express(),FILE=E.DB_FILE||path.join(__dirname,'db.json'),KINDS=['memory','tasks','schedule'];
const gem=E.GEMINI_API_KEY,key=gem||E.OPENAI_API_KEY;
const URL_=E.AI_URL||(gem?'https://generativelanguage.googleapis.com/v1beta/openai/chat/completions':'https://api.openai.com/v1/chat/completions');
const model=E.AI_MODEL||(gem?'gemini-3.8-flash':'gpt-4o-mini');
let db={chat:[],memory:[],tasks:[],schedule:[]};
if(fs.existsSync(FILE))db=JSON.parse(fs.readFileSync(FILE));
const save=()=>fs.writeFileSync(FILE,JSON.stringify(db));
app.use((q,s,n)=>{s.set({'Access-Control-Allow-Origin':'*','Access-Control-Allow-Headers':'Content-Type,Authorization','Access-Control-Allow-Methods':'GET,POST,PUT,DELETE'});q.method==='OPTIONS'?s.sendStatus(204):n()});
app.use(express.json({limit:'500kb'}));
app.use(express.static(path.join(__dirname,'../frontend')));
app.get('/api/health',(q,s)=>s.json({ok:true,aiKeySet:!!key,model}));
app.use('/api',(q,s,n)=>E.APP_TOKEN&&q.get('authorization')==='Bearer '+E.APP_TOKEN?n():s.status(401).json({error:E.APP_TOKEN?'Wrong app token':'Set APP_TOKEN on the server'}));
app.post('/api/chat',async(q,s)=>{
 const {history,memory=[],tasks=[],schedule=[],now=''}=q.body||{};
 if(!Array.isArray(history)||!history.length)return s.status(400).json({error:'Invalid request'});
 if(!key)return s.status(500).json({error:'Set GEMINI_API_KEY or OPENAI_API_KEY on the server'});
 const system=`You are HANA, a personal assistant. Now: ${now}. User data: ${JSON.stringify({memory,tasks,schedule})}. Reply only as JSON {"reply":"text","actions":[{"type":"memory|task|schedule","text":"","date":"YYYY-MM-DD","time":"HH:MM"}]}. Add actions only when asked to save something. Ask if a detail is missing.`;
 try{
 let r;
let j;

for (let attempt = 0; attempt < 3; attempt++) {
    r = await fetch(URL_, {
        method: 'POST',
        signal: AbortSignal.timeout(30000),
        headers: {
            'Content-Type': 'application/json',
            Authorization: 'Bearer ' + key
        },
        body: JSON.stringify({
            model,
            response_format: { type: 'json_object' },
            messages: [
                { role: 'system', content: system },
                ...history.slice(-10).map(m => ({
                    role: m?.me ? 'user' : 'assistant',
                    content: String(m?.text ?? '')
                }))
            ]
        })
    });

    j = await r.json();

    if (r.ok) break;

    // Retry temporary server errors
    if (![429, 500, 502, 503, 504].includes(r.status)) {
        break;
    }

    if (attempt < 2) {
        await new Promise(resolve =>
            setTimeout(resolve, 1500 * (attempt + 1))
        );
    }
}
  if(!r.ok)return s.status(502).json({error:'AI error: '+((j.error||j[0]?.error)?.message||r.status)});
  const text=j.choices[0].message.content;let out;
  try{out=JSON.parse(text)}catch{out={reply:text}}
  const reply=String(out?.reply||(out?.actions?.length?'Done.':'No answer. Please try again.'));
  db.chat.push(history.at(-1),{text:reply});save();
  s.json({reply,actions:Array.isArray(out?.actions)?out.actions:[]});
try {
    let r;
    let j;

    for (let attempt = 0; attempt < 3; attempt++) {
        r = await fetch(URL_, {
            method: 'POST',
            signal: AbortSignal.timeout(30000),
            headers: {
                'Content-Type': 'application/json',
                Authorization: 'Bearer ' + key
            },
            body: JSON.stringify({
                model,
                response_format: { type: 'json_object' },
                messages: [
                    { role: 'system', content: system },
                    ...history.slice(-10).map(m => ({
                        role: m?.me ? 'user' : 'assistant',
                        content: String(m?.text ?? '')
                    }))
                ]
            })
        });

        j = await r.json();

        if (r.ok) break;

        if (![429, 500, 502, 503, 504].includes(r.status)) {
            break;
        }

        if (attempt < 2) {
            await new Promise(resolve =>
                setTimeout(resolve, 1500 * (attempt + 1))
            );
        }
    }

    if (!r.ok) {
        const message = j?.error?.message || r.status;
        return s.status(502).json({
            error: 'AI error: ' + message
        });
    }

    const text = j?.choices?.[0]?.message?.content;

    if (typeof text !== 'string') {
        return s.status(502).json({
            error: 'AI returned an invalid response'
        });
    }

    let out;
    try {
        out = JSON.parse(text);
    } catch {
        out = { reply: text };
    }

    const reply = String(
        out?.reply ||
        (out?.actions?.length ? 'Done.' : 'No answer. Please try again.')
    );

    db.chat.push(history.at(-1), { text: reply });
    save();

    s.json({
        reply,
        actions: Array.isArray(out?.actions) ? out.actions : []
    });

} catch (error) {
    console.error('HANA AI ERROR:', error);
    return s.status(502).json({
        error: 'AI service unreachable',
        details: error.message
    });
}
}
});
app.route('/api/chat/history').get((q,s)=>s.json(db.chat)).delete((q,s)=>{db.chat=[];save();s.json({ok:true})});
app.route('/api/state').get((q,s)=>s.json(db)).put((q,s)=>{for(const k of KINDS)if(Array.isArray(q.body?.[k]))db[k]=q.body[k];save();s.json({ok:true})});
const R='/api/:kind(memory|tasks|schedule)';
app.route(R).get((q,s)=>s.json(db[q.params.kind])).post((q,s)=>{if(!q.body?.text)return s.status(400).json({error:'text is required'});const o={...q.body,id:Date.now()%2e9};db[q.params.kind].push(o);save();s.status(201).json(o)});
app.route(R+'/:id').put((q,s)=>{const o=db[q.params.kind].find(x=>x.id==q.params.id);if(!o)return s.sendStatus(404);Object.assign(o,q.body,{id:o.id});save();s.json(o)})
 .delete((q,s)=>{db[q.params.kind]=db[q.params.kind].filter(x=>x.id!=q.params.id);save();s.json({ok:true})});
app.get("/", (req, res) => {
    res.send("HANA-AI Server is Running!");
});
app.listen(E.PORT||3000,()=>console.log('HANA running, AI key '+(key?'set':'MISSING')));
