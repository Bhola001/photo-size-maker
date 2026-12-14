
const $ = id => document.getElementById(id);

const canvas = $("photoCanvas");
const ctx = canvas.getContext("2d");

let img = null;
let rotation = 0;
let flip = false;
let bg = "#ffffff";

const presets = {
    "35x45": [35,45,"mm"],
    "2x2": [2,2,"in"],
    "25x35": [25,35,"mm"],
    "4x6": [4,6,"in"],
    "full": [4,6,"in"]
};

function dimensions() {
    return {
        w: Math.max(1, +$("width").value || 35),
        h: Math.max(1, +$("height").value || 45),
        u: $("unit").value
    };
}

function toMM(v,u) {
    if(u==="mm") return v;
    if(u==="cm") return v*10;
    if(u==="in") return v*25.4;
    return v*25.4/300;
}

function toPixels(v,u,dpi) {
    return u==="px" ? v : Math.round(toMM(v,u)*dpi/25.4);
}

$("preset").onchange = () => {
    const p = $("preset").value;

    if(p!=="custom" && presets[p]) {
        const [w,h,u] = presets[p];
        $("width").value = w;
        $("height").value = h;
        $("unit").value = u;
    }

    render();
    updateSheet();
};

$("browseBtn").onclick = () => $("fileInput").click();

$("fileInput").onchange = e => loadFile(e.target.files[0]);

function loadFile(file) {
    if(!file) return;

    if(!/^image\/(jpeg|png|webp)$/.test(file.type)) {
        alert("Please choose JPG, PNG or WEBP.");
        return;
    }

    const url = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
        img = image;
        rotation = 0;
        flip = false;

        $("emptyState").style.display = "none";
        canvas.style.display = "block";
        $("imageStatus").textContent = file.name;

        render();
        updateSheet();

        URL.revokeObjectURL(url);
    };

    image.src = url;
}

const dz = $("dropzone");

["dragenter","dragover"].forEach(event => {
    dz.addEventListener(event,e => {
        e.preventDefault();
        dz.classList.add("drag");
    });
});

["dragleave","drop"].forEach(event => {
    dz.addEventListener(event,e => {
        e.preventDefault();
        dz.classList.remove("drag");
    });
});

dz.addEventListener("drop",e => {
    loadFile(e.dataTransfer.files[0]);
});

function render() {
    if(!img) return;

    const d = dimensions();
    const dpi = +$("dpi").value || 300;

    let w = toPixels(d.w,d.u,dpi);
    let h = toPixels(d.h,d.u,dpi);

    let ratio = w/h;

    let displayH = 540;
    let displayW = Math.round(displayH*ratio);

    if(displayW>420) {
        displayW=420;
        displayH=Math.round(displayW/ratio);
    }

    canvas.width=displayW;
    canvas.height=displayH;

    ctx.fillStyle=bg;
    ctx.fillRect(0,0,canvas.width,canvas.height);

    let iw=img.width;
    let ih=img.height;

    if(rotation%180) [iw,ih]=[ih,iw];

    let zoom=+$("zoom").value/100;
    let scale=Math.max(canvas.width/iw,canvas.height/ih)*zoom;

    let dw=img.width*scale;
    let dh=img.height*scale;

    ctx.save();

    ctx.translate(canvas.width/2,canvas.height/2);
    ctx.rotate(rotation*Math.PI/180);
    ctx.scale(flip?-1:1,1);

    ctx.filter=`brightness(${$("brightness").value}%) contrast(${$("contrast").value}%)`;

    ctx.drawImage(img,-dw/2,-dh/2,dw,dh);

    ctx.restore();
    ctx.filter="none";

    $("dimensions").textContent=`${d.w} × ${d.h} ${d.u}`;
    $("resolution").textContent=`${w} × ${h} px @ ${dpi} DPI`;

    $("zoomOut").textContent=$("zoom").value+"%";
    $("brightOut").textContent=$("brightness").value+"%";
    $("contrastOut").textContent=$("contrast").value+"%";
}

function sheetSize() {
    const p=$("paper").value;

    if(p==="A4") return [210,297];
    if(p==="A5") return [148,210];

    return [101.6,152.4];
}

function layout() {
    const [pw,ph]=sheetSize();
    const d=dimensions();

    const iw=toMM(d.w,d.u);
    const ih=toMM(d.h,d.u);

    const margin=Math.max(0,+$("margin").value||0);
    const gap=Math.max(0,+$("spacing").value||0);

    const cols=Math.max(1,Math.floor((pw-2*margin+gap)/(iw+gap)));
    const rows=Math.max(1,Math.floor((ph-2*margin+gap)/(ih+gap)));

    return {
        pw,ph,iw,ih,margin,gap,cols,rows,
        capacity:cols*rows
    };
}

function updateSheet() {
    const l=layout();

    let copies=$("copies").value==="custom"
        ? Math.max(1,+$("customCopies").value||1)
        : +$("copies").value;

    const count=Math.min(copies,l.capacity);

    $("fitCount").textContent=`${count} of ${copies} copies`;

    const paper=$("paper").value;

    $("paperLabel").textContent=
        paper==="A4"?"A4 sheet":
        paper==="A5"?"A5 sheet":"4 × 6 inch sheet";

    const dpi=+$("dpi").value;

    $("sheetResolution").textContent=
        `${Math.round(l.pw/25.4*dpi)} × ${Math.round(l.ph/25.4*dpi)} px @ ${dpi} DPI`;

    const mini=$("sheetMini");
    mini.innerHTML="";
    mini.style.aspectRatio=l.pw+"/"+l.ph;

    if(!img) {
        mini.textContent="PRINT SHEET";
        return;
    }

    for(let i=0;i<Math.min(count,30);i++) {
        const item=document.createElement("span");
        item.style.cssText=
            `width:${100/l.cols-2}%;height:${100/l.rows-2}%;background:#e7e7ef;border:1px solid #bbb;`;
        mini.appendChild(item);
    }
}

function makeEditedCanvas(dpi=300) {
    if(!img) return null;

    const d=dimensions();

    const out=document.createElement("canvas");
    out.width=toPixels(d.w,d.u,dpi);
    out.height=toPixels(d.h,d.u,dpi);

    const c=out.getContext("2d");

    c.fillStyle=bg;
    c.fillRect(0,0,out.width,out.height);

    let iw=img.width;
    let ih=img.height;

    if(rotation%180) [iw,ih]=[ih,iw];

    const zoom=+$("zoom").value/100;
    const scale=Math.max(out.width/iw,out.height/ih)*zoom;

    const dw=img.width*scale;
    const dh=img.height*scale;

    c.save();
    c.translate(out.width/2,out.height/2);
    c.rotate(rotation*Math.PI/180);
    c.scale(flip?-1:1,1);

    c.filter=`brightness(${$("brightness").value}%) contrast(${$("contrast").value}%)`;
    c.drawImage(img,-dw/2,-dh/2,dw,dh);

    c.restore();

    return out;
}

function makeSheet() {
    if(!img) return null;

    const l=layout();
    const dpi=+$("dpi").value;

    let copies=$("copies").value==="custom"
        ? Math.max(1,+$("customCopies").value||1)
        : +$("copies").value;

    copies=Math.min(copies,l.capacity);

    const out=document.createElement("canvas");

    out.width=Math.round(l.pw/25.4*dpi);
    out.height=Math.round(l.ph/25.4*dpi);

    const c=out.getContext("2d");

    c.fillStyle="#fff";
    c.fillRect(0,0,out.width,out.height);

    const photo=makeEditedCanvas(dpi);

    const scale=dpi/25.4;
    const iw=l.iw*scale;
    const ih=l.ih*scale;
    const gap=l.gap*scale;

    const usedW=l.cols*iw+(l.cols-1)*gap;
    const rows=Math.ceil(copies/l.cols);
    const usedH=rows*ih+(rows-1)*gap;

    const startX=(out.width-usedW)/2;
    const startY=(out.height-usedH)/2;

    for(let i=0;i<copies;i++) {
        const col=i%l.cols;
        const row=Math.floor(i/l.cols);

        const x=startX+col*(iw+gap);
        const y=startY+row*(ih+gap);

        c.drawImage(photo,x,y,iw,ih);

        if($("border").checked) {
            c.strokeStyle="#999";
            c.lineWidth=Math.max(1,dpi/300);
            c.strokeRect(x,y,iw,ih);
        }
    }

    return out;
}

function download(canvas,name,type="image/png") {
    canvas.toBlob(blob => {
        if(!blob) return;

        const a=document.createElement("a");
        a.href=URL.createObjectURL(blob);
        a.download=name;
        a.click();

        setTimeout(()=>URL.revokeObjectURL(a.href),1500);
    },type);
}

$("downloadPhoto").onclick=()=>{
    const c=makeEditedCanvas(+$("dpi").value);

    if(c) download(c,"edited-photo.png");
    else alert("Upload a photo first.");
};

$("downloadSheet").onclick=()=>{
    const c=makeSheet();

    if(c) download(c,"photo-print-sheet.png");
    else alert("Upload a photo first.");
};

$("downloadPdf").onclick=()=>{
    const c=makeSheet();

    if(!c) {
        alert("Upload a photo first.");
        return;
    }

    if(!window.jspdf) {
        alert("PDF library unavailable. Please check internet connection.");
        return;
    }

    const paper=$("paper").value;

    const format=paper==="4x6"
        ? [101.6,152.4]
        : paper.toLowerCase();

    const pdf=new window.jspdf.jsPDF({
        orientation:"portrait",
        unit:"mm",
        format
    });

    pdf.addImage(
        c.toDataURL("image/png"),
        "PNG",
        0,0,
        pdf.internal.pageSize.getWidth(),
        pdf.internal.pageSize.getHeight()
    );

    pdf.save("photo-print-sheet.pdf");
};

$("rotateBtn").onclick=()=>{
    rotation=(rotation+90)%360;
    render();
};

$("flipBtn").onclick=()=>{
    flip=!flip;
    render();
};

document.querySelectorAll(".swatch").forEach(button=>{
    button.onclick=()=>{
        bg=button.dataset.bg;
        render();
    };
});

$("customBg").oninput=e=>{
    bg=e.target.value;
    render();
};

[
    "width","height","unit","zoom",
    "brightness","contrast","dpi"
].forEach(id=>{
    $(id).addEventListener("input",()=>{
        render();
        updateSheet();
    });
});

["paper","spacing","margin","border","copies","customCopies"].forEach(id=>{
    $(id).addEventListener("input",updateSheet);
});

$("copies").onchange=()=>{
    $("customCopiesWrap").hidden=$("copies").value!=="custom";
    updateSheet();
};

$("themeBtn").onclick=()=>{
    document.body.classList.toggle("dark");
};

$("resetBtn").onclick=()=>{
    img=null;
    rotation=0;
    flip=false;
    bg="#ffffff";

    $("fileInput").value="";
    canvas.style.display="none";
    $("emptyState").style.display="flex";
    $("imageStatus").textContent="No image uploaded";

    $("zoom").value=100;
    $("brightness").value=100;
    $("contrast").value=100;

    render();
    updateSheet();
};

updateSheet();
