function pack(files){
 const out=[],index=[],enc=new TextEncoder()
 let offset=0,size=0
 function record(length){
 const bytes=new Uint8Array(length),v=new DataView(bytes.buffer)
 return {bytes,w:(n,x)=>v.setUint16(n,x,true),d:(n,x)=>v.setUint32(n,x,true)}
 }
 for(const [path,text] of Object.entries(files)){
 let name=enc.encode(path),data=enc.encode(text),crc=-1
 for(let b of data){
 crc^=b
 for(let i=0;i<8;i++)crc=(crc>>>1)^((crc&1)?0xedb88320:0)
 }
 const l=record(30),c=record(46)
 l.d(0,0x04034b50);c.d(0,0x02014b50);c.w(4,20);c.d(42,offset)
 for(const [r,n] of [[l,4],[c,6]]){
 r.w(n,20);r.w(n+2,2048);r.w(n+8,33);r.d(n+10,~crc);r.d(n+14,data.length);r.d(n+18,data.length);r.w(n+22,name.length)
 }
 out.push(l.bytes,name,data);index.push(c.bytes,name)
 offset+=30+name.length+data.length;size+=46+name.length
 }
 const end=record(22)
 end.d(0,0x06054b50);end.w(8,index.length/2);end.w(10,index.length/2);end.d(12,size);end.d(16,offset)
 return new Blob([...out,...index,end.bytes],{type:'application/zip'})
}
function packageKept(){
 let list=items.filter(x=>vote(x.slug)==='keep')
 if(!list.length)return
 const files={'README.md':'# DD Fiz · Выбранные модули\n\nПодключите style.css и создайте div с классом, совпадающим со slug модуля. Вызовите await mount(root, {user, signal, toast}) из index.mjs. Перед удалением вызовите abort() и функцию очистки, если она возвращена. Проверки запускаются командой node --test checks.mjs в папке модуля. Перед использованием на занятии нужна проверка преподавателя.\n','modules.json':JSON.stringify(list.map(({seq,slug,title,role,ideas,hook})=>({seq,slug,title,role,ideas,hook})),null,2)}
 for(const x of list)for(const [name,body] of Object.entries(x.files))files['modules/'+x.slug+'/'+name]=body
 download('DD Fiz — Мой состав.zip',pack(files),'application/zip')
}
