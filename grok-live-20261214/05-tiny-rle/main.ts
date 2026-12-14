f=require('fs')
f.globSync('/i*/*').map(x=>f.writeFileSync(x.replace(/in/g,'out'),`${f.readFileSync(x)}`.replace(/\d+\n|(.)\1*/g,(m,c)=>c?m.length+c:'')))