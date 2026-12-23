"use strict";
const $ = selector => document.querySelector(selector);
const paths = {
  menu:"M2 6h20M2 12h20M2 18h20",
  search:"M17 17l5 5M19 10.5a8.5 8.5 0 1 1-17 0 8.5 8.5 0 1 1 17 0",
  bag:"M4 7h16l1 15H3L4 7ZM8 9V6a4 4 0 0 1 8 0v3",
  heart:"M12 21 3.5 12C-2 5 6-1 12 6c6-7 14 0 8.5 6Z",
  left:"M21 12H3m7-7-7 7 7 7",
  right:"M3 12h18m-7-7 7 7-7 7",
  close:"M5 5l14 14M19 5 5 19",
  plus:"M12 4v16M4 12h16"
};
const icon = key => `<svg aria-hidden="true" viewBox="0 0 24 24"><path d="${paths[key]}"/></svg>`;
document.querySelectorAll("[data-icon]").forEach(el => el.innerHTML = icon(el.dataset.icon));
const money = n => "€" + (Number.isInteger(n) ? n : n.toFixed(2));
const product = id => products.find(p => p.id === Number(id));
const price = p => `<span class="price">${money(p.price)}${p.compare ? " <s>"+money(p.compare)+"</s>" : ""}</span>`;
const image = p => `<img src="${p.img}" alt="${p.alt}" loading="lazy">`;
const categories = ["All","Clothing","Footwear","Accessories","Sale"];
let filter = "All", slide = 0, selected, size, quantity, discount = false;
let saved = [], bag = [];
try {
  const state = JSON.parse(localStorage.getItem("northline-v1") || "{}");
  saved = products.filter(p => state.saved?.includes(p.id)).map(p => p.id);
  bag = (state.bag || []).filter(l => product(l.id)?.sizes.includes(l.size) && Number.isSafeInteger(l.qty) && l.qty > 0);
} catch { /* Storage can be unavailable in private browsing. */ }

function sync() {
  try { localStorage.setItem("northline-v1", JSON.stringify({saved,bag})); } catch {}
  for (const [key,count] of [["bag",bag.reduce((sum,l)=>sum+l.qty,0)],["heart",saved.length]]) {
    const button = $('.tools [data-icon="'+key+'"]');
    button.innerHTML = icon(key) + (count ? '<b>'+count+'</b>' : "");
    button.setAttribute("aria-label",(key==="bag"?"Shopping bag":"Wishlist")+" ("+count+")");
  }
}

const slides = [
  [1,"New collection","The Winter <i>Edit</i>",$("#lead").textContent,"Shop the collection","All","6%"],
  [3,"Outerwear","Winter <i>Layers</i>","A wrap collar and a cloud-white finish give the classic puffer a softer silhouette.","Shop clothing","Clothing","3%"],
  [2,"Footwear","Court <i>Classics</i>","White leather, a cushioned sole and a low profile that pairs easily with winter layers.","Shop footwear","Footwear","48%"]
];
function showSlide(index) {
  slide = (index + slides.length) % slides.length;
  const [id,label,title,lead,cta,category,y] = slides[slide];
  const p = product(id);
  $("#cover").src = p.img;
  $("#cover").alt = p.alt;
  $("#cover").style.objectPosition = "50% "+y;
  $("#label").textContent = label;
  $("h1").innerHTML = title;
  $("#lead").textContent = lead;
  $("#cta").innerHTML = cta + icon("right");
  $("#cta").dataset.filter = category;
  $("#number").textContent = "0"+(slide+1);
  $(".track").style.setProperty("--progress", (slide+1)*100/slides.length+"%");
  $("#feature").dataset.open = id;
  $("#feature").innerHTML = icon("plus")+p.name+" · "+money(p.price);
}

function tabs(options) {
  return options.map(c => `<button data-filter="${c}" aria-pressed="${filter===c}">${c==="All"?"Shop all":c}</button>`).join("");
}
function grid() {
  $("h2").textContent = filter==="Saved" ? "Wishlist" : "The Collection";
  $("#tabs").innerHTML = tabs(filter==="Saved"?[...categories,"Saved"]:categories);
  const items = products.filter(p => filter==="All" || filter===p.catLabel ||
    (filter==="Saved" && saved.includes(p.id)) || (filter==="Sale" && p.compare));
  const order = $("#sort").value;
  items.sort((a,b) => order==="new" ? Number(b.badge==="New")-Number(a.badge==="New") : order*(a.price-b.price));
  $("#grid").innerHTML = items.map(p => `<article>
    <button class="item" data-open="${p.id}">
      <span class="frame">${image(p)}</span>
      ${p.badge ? '<span class="tag">'+p.badge+'</span>' : ""}
      ${p.name}${price(p)}
    </button>
    <button class="heart" data-save="${p.id}" aria-label="Save ${p.name}" aria-pressed="${saved.includes(p.id)}">${icon("heart")}</button>
  </article>`).join("") || '<div class="empty"><p>Your wishlist is empty. Tap a heart to save an item.</p><button class="primary" data-filter="All">Explore collection</button></div>';
}
$("#sort").onchange = grid;
const dialog = $("dialog");
function panel(title,content) {
  $("#panel").innerHTML = '<h3 id="title">'+title+'</h3>'+content;
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  $(".close").focus();
}
function search() {
  panel("Search",'<input type="search" id="query" aria-label="Search products" placeholder="Search products"><div id="results" aria-live="polite"></div>');
  const query = $("#query");
  query.oninput = () => {
    const matches = products.filter(p => (p.name+" "+p.cat+" "+p.desc).toLowerCase().includes(query.value.toLowerCase().trim()));
    $("#results").innerHTML = matches.map(p=>`<button class="line" data-open="${p.id}">${image(p)}<span>${p.name}${price(p)}</span></button>`).join("") || "<p>No matches. Try a different name or category.</p>";
  };
  query.focus();
  query.oninput();
}
function step(n,index="product") {
  return `<span class="step"><button aria-label="Decrease quantity" data-index="${index}" data-change="-1">−</button>${n}<button aria-label="Increase quantity" data-index="${index}" data-change="1">+</button></span>`;
}
function detail(p) {
  selected = p;
  quantity = 1;
  size = p.sizes.length===1 ? p.sizes[0] : null;
  panel(p.name,`${image(p)}${price(p)}<p>${p.desc}</p>
    ${p.cat==="footwear"?"EU size":"Size"}
    <div class="sizes">${p.sizes.map(s=>`<button data-size="${s}" aria-pressed="${size===s}">${s}</button>`).join("")}</div>
    <div class="row">Quantity <span id="qty">${step(1)}</span></div>
    <div role="alert" id="error"></div><button class="primary" data-action="add" id="add">Add to bag · ${money(p.price)}</button>`);
}
function add() {
  if (!size) { $("#error").textContent = "Choose a size first."; return; }
  const line = bag.find(l => l.id===selected.id && l.size===size);
  if (line) line.qty += quantity;
  else bag.push({id:selected.id,size,qty:quantity});
  sync();
  showBag();
}
function totals() {
  const subtotal = bag.reduce((sum,l)=>sum+product(l.id).price*l.qty,0);
  const reduction = discount ? subtotal/10 : 0;
  const shipping = subtotal-reduction >= 75 ? 0 : 4.95;
  return `<div class="row">Subtotal <span>${money(subtotal)}</span></div>
    ${discount?'<div class="row">WELCOME10 <span>−'+money(reduction)+'</span></div>':""}
    <div class="row">Shipping <span>${shipping?money(shipping):"Free"}</span></div>
    <strong class="row">Total <span>${money(subtotal-reduction+shipping)}</span></strong>`;
}
function showBag() {
  if (!bag.length) {
    discount = false;
    panel("Shopping bag",'<p>Your bag is empty.</p><button class="primary" data-filter="All">Shop all</button>');
    return;
  }
  const lines = bag.map((l,i) => {
    const p = product(l.id);
    return `<div class="line">${image(p)}<div>${p.name} · ${l.size}${price({...p,price:p.price*l.qty,compare:null})}
      <div class="row">${step(l.qty,i)}<button class="link" data-remove="${i}">Remove</button></div></div></div>`;
  }).join("");
  panel("Shopping bag",lines + (discount ? "" : `<form class="row" id="promo"><input aria-label="Promo code" placeholder="Promo code" required><button>Apply</button></form>
    <p role="status">Use WELCOME10 for 10% off.</p>`) + totals() + '<button class="primary" data-action="checkout">Demo checkout</button><button class="link" data-action="close">Continue shopping</button>');
  if (!discount) $("#promo").onsubmit = e => {
    e.preventDefault();
    discount = $("#promo input").value.trim().toUpperCase()==="WELCOME10";
    if (discount) showBag();
    else $('[role="status"]').textContent = "Invalid code. Try WELCOME10.";
  };
}
const actions = {
  menu:()=>panel("Shop",'<div class="sizes">'+tabs(categories)+'</div><button data-action="info">Shipping &amp; returns</button>'),
  info:()=>panel("Shipping &amp; returns","<p>Tracked delivery within Europe costs €4.95 and is free from €75 after discounts.</p><p>Items can be returned within 30 days for a refund.</p><p>This storefront is a preview. Orders and returns are unavailable.</p>"),
  close:()=>dialog.close(), search, bag:showBag, add,
  prev:()=>showSlide(slide-1), next:()=>showSlide(slide+1),
  checkout:()=>panel("Demo checkout","<p>Preview only. No payment will be taken and no order will be sent.</p>"+totals()+'<button class="primary" data-action="finish">Finish demo</button><button class="link" data-action="bag">Back to bag</button>'),
  finish:()=>panel("Demo complete",'<p>No order was placed. Your items are still in your bag.</p><button class="primary" data-filter="All">Continue shopping</button>')
};
document.addEventListener("click", e => {
  if (e.target===dialog && e.clientX<dialog.getBoundingClientRect().left) dialog.close();
  const button = e.target.closest("button");
  if (!button) return;
  const d = button.dataset;
  if (d.action) actions[d.action]();
  if (d.filter) {
    dialog.close();
    filter = d.filter;
    grid();
    $("#shop").scrollIntoView();
    $("#tabs [aria-pressed=true]").scrollIntoView({block:"nearest",inline:"nearest"});
  }
  if (d.open) detail(product(d.open));
  if (d.save) {
    const id = Number(d.save);
    saved = saved.includes(id) ? saved.filter(n=>n!==id) : [...saved,id];
    sync();
    if (filter==="Saved") grid();
    else button.setAttribute("aria-pressed",saved.includes(id));
  }
  if (d.size) {
    size = d.size;
    document.querySelectorAll("[data-size]").forEach(b=>b.setAttribute("aria-pressed",b===button));
    $("#error").textContent = "";
  }
  if (d.change && d.index==="product") {
    quantity = Math.max(1,quantity+Number(d.change));
    $("#qty").innerHTML = step(quantity);
    $("#add").textContent = "Add to bag · "+money(quantity*selected.price);
  } else if (d.change || d.remove!==undefined) {
    const offset = dialog.scrollTop;
    if (d.change) bag[d.index].qty = Math.max(1,bag[d.index].qty+Number(d.change));
    else bag.splice(Number(d.remove),1);
    sync();
    showBag();
    dialog.scrollTop = offset;
  }
});
showSlide(0);
sync();
grid();
