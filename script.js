/* =========================================================
   Gezi Rotası – İstanbul Gezi ve Bütçe Planlayıcı
   script.js  (tüm sayfalar bu tek dosyayı kullanır)

   Bölümler:
   1. Sabitler ve yardımcı fonksiyonlar
   2. Tarayıcı depolama (Local / Session Storage)
   3. Veri yükleme (Fetch API + JSON)
   4. Ortak özellikler (tema, menü, aktif link, rozet, footer)
   5. Ana sayfa
   6. Gezilecek Yerler sayfası
   7. Gezi Planım sayfası
   8. Başlatma
   ========================================================= */

"use strict";

/* ---------- 1. Sabitler ve yardımcı fonksiyonlar ---------- */
const VERI_DOSYASI = "data.json";
const GUNLUK_GEZI_SAATI = 8;          // Bir günde en fazla kaç saat gezilir
const GUNLUK_TOPLU_TASIMA = 4;        // Günde ortalama biniş sayısı
const GUNLUK_TAKSI = 2;               // Taksi ağırlıklı planda günlük taksi sayısı
const TAKSI_KAPASITE = 4;             // Bir taksiye binen kişi sayısı

const ANAHTAR = {
  tema: "gr_tema",
  favoriler: "gr_favoriler",
  filtre: "gr_filtre",
  plan: "gr_plan",
  taslak: "gr_form_taslak"   // sessionStorage
};

const paraBicim = new Intl.NumberFormat("tr-TR", { style: "currency", currency: "TRY", maximumFractionDigits: 0 });

/** Sayıyı Türk lirası biçiminde yazar: 1500 -> "₺1.500" */
function tl(sayi) {
  return paraBicim.format(sayi);
}

/** Türkçe karakterlere uygun küçük harfe çevirir (İ -> i, I -> ı). */
function kucukHarf(metin) {
  return String(metin).toLocaleLowerCase("tr-TR").trim();
}

/**
 * Güvenli eleman oluşturma yardımcısı.
 * innerHTML yerine textContent kullanır; böylece kullanıcı girdisi HTML olarak çalışmaz (XSS koruması).
 */
function el(etiket, ozellikler = {}, metin = "") {
  const eleman = document.createElement(etiket);
  for (const [ad, deger] of Object.entries(ozellikler)) {
    if (ad === "class") eleman.className = deger;
    else if (ad === "dataset") Object.assign(eleman.dataset, deger);
    else eleman.setAttribute(ad, deger);
  }
  if (metin !== "") eleman.textContent = metin;
  return eleman;
}

/** Ekranın altında kısa süreli bilgi mesajı gösterir. */
function bildirimGoster(mesaj) {
  const alan = document.getElementById("bildirimAlani");
  if (!alan) return;
  const kutu = el("div", { class: "bildirim" }, mesaj);
  alan.append(kutu);
  setTimeout(() => {
    kutu.classList.add("cikis");
    setTimeout(() => kutu.remove(), 300);
  }, 2400);
}

/** Saat değerini okunur yazar: 1.5 -> "1,5 saat" */
function saatYaz(saat) {
  return `${saat.toLocaleString("tr-TR")} saat`;
}

/* ---------- 2. Tarayıcı depolama ---------- */
/** localStorage/sessionStorage'dan JSON okur; hata olursa varsayılanı döndürür. */
function depoOku(anahtar, varsayilan, depo = localStorage) {
  try {
    const ham = depo.getItem(anahtar);
    return ham === null ? varsayilan : JSON.parse(ham);
  } catch (hata) {
    console.warn("Depolama okunamadı:", anahtar, hata);
    return varsayilan;
  }
}

function depoYaz(anahtar, deger, depo = localStorage) {
  try {
    depo.setItem(anahtar, JSON.stringify(deger));
  } catch (hata) {
    console.warn("Depolama yazılamadı:", anahtar, hata);
  }
}

/** Favori (plana eklenen) yer id'lerinin dizisi */
function favorileriGetir() {
  const liste = depoOku(ANAHTAR.favoriler, []);
  return Array.isArray(liste) ? liste.filter(Number.isInteger) : [];
}

function favoriMi(id) {
  return favorileriGetir().includes(id);
}

/** Favoriyi ekler/çıkarır, yeni durumu (true = eklendi) döndürür. */
function favoriDegistir(id) {
  let liste = favorileriGetir();
  let eklendi;
  if (liste.includes(id)) {
    liste = liste.filter((x) => x !== id);
    eklendi = false;
  } else {
    liste.push(id);
    eklendi = true;
  }
  depoYaz(ANAHTAR.favoriler, liste);
  favoriRozetiniGuncelle(true);
  return eklendi;
}

/* ---------- 3. Veri yükleme (Fetch API) ---------- */
let veriOnbellek = null;

/** data.json dosyasını Fetch API ile bir kez yükler, sonra önbellekten verir. */
async function veriYukle() {
  if (veriOnbellek) return veriOnbellek;
  const yanit = await fetch(VERI_DOSYASI);
  if (!yanit.ok) {
    throw new Error(`Veri dosyası okunamadı (HTTP ${yanit.status})`);
  }
  const veri = await yanit.json();
  if (!Array.isArray(veri.yerler)) {
    throw new Error("Veri biçimi hatalı: 'yerler' listesi bulunamadı");
  }
  veriOnbellek = veri;
  return veri;
}

/** Fetch hatasında kullanıcıya anlaşılır bir kutu gösterir. */
function hataKutusu(hata, tekrarDene) {
  const kutu = el("div", { class: "hata-kutu", role: "alert" });
  kutu.append(el("strong", {}, "Veriler yüklenemedi. "));
  kutu.append(document.createTextNode(hata.message + ". "));
  if (location.protocol === "file:") {
    kutu.append(el("p", { class: "kucuk" },
      "İpucu: Tarayıcılar güvenlik nedeniyle file:// adresinde fetch() isteğine izin vermez. Projeyi VS Code Live Server ile (http://) açın."));
  }
  if (tekrarDene) {
    const dugme = el("button", { type: "button", class: "dugme dugme-cerceve dugme-kucuk" }, "Tekrar dene");
    dugme.addEventListener("click", tekrarDene);
    kutu.append(dugme);
  }
  console.warn("Veri yükleme hatası:", hata.message);
  return kutu;
}

/* ---------- 4. Ortak özellikler ---------- */
function temaUygula(tema) {
  const koyu = tema === "koyu";
  document.documentElement.dataset.tema = koyu ? "koyu" : "acik";
  const dugme = document.getElementById("temaDugme");
  if (dugme) {
    dugme.setAttribute("aria-pressed", String(koyu));
    dugme.querySelector(".tema-ikon").textContent = koyu ? "☀️" : "🌙";
    dugme.querySelector(".tema-yazi").textContent = koyu ? "Açık tema" : "Koyu tema";
  }
}

function temaBaslat() {
  // Kayıtlı tercih yoksa işletim sisteminin tercihine bakılır
  const sistemKoyu = window.matchMedia("(prefers-color-scheme: dark)").matches;
  const kayitli = depoOku(ANAHTAR.tema, sistemKoyu ? "koyu" : "acik");
  temaUygula(kayitli);

  document.getElementById("temaDugme")?.addEventListener("click", () => {
    const yeni = document.documentElement.dataset.tema === "koyu" ? "acik" : "koyu";
    temaUygula(yeni);
    depoYaz(ANAHTAR.tema, yeni);
  });
  // Sayfa açılışında renk geçişi animasyonu olmasın diye sınıfı sonradan ekliyoruz
  requestAnimationFrame(() => document.body.classList.add("gecis-hazir"));
}

function menuBaslat() {
  const dugme = document.getElementById("menuDugme");
  const menu = document.getElementById("anaMenu");
  if (!dugme || !menu) return;

  dugme.addEventListener("click", () => {
    const acik = menu.classList.toggle("acik");
    dugme.setAttribute("aria-expanded", String(acik));
  });
  // Escape tuşu menüyü kapatır
  document.addEventListener("keydown", (olay) => {
    if (olay.key === "Escape" && menu.classList.contains("acik")) {
      menu.classList.remove("acik");
      dugme.setAttribute("aria-expanded", "false");
      dugme.focus();
    }
  });
}

/** Bulunduğumuz sayfanın menü linkine "aktif" sınıfı ekler. */
function aktifLinkiIsaretle() {
  const dosya = location.pathname.split("/").pop() || "index.html";
  const linkler = document.querySelectorAll(".ana-nav a");
  for (const link of linkler) {
    if (link.getAttribute("href") === dosya) {
      link.classList.add("aktif");
      link.setAttribute("aria-current", "page");
    }
  }
}

function favoriRozetiniGuncelle(animasyon = false) {
  const sayi = favorileriGetir().length;
  document.querySelectorAll("[data-fav-sayac]").forEach((rozet) => {
    rozet.textContent = sayi;
    rozet.setAttribute("aria-label", `${sayi} yer seçildi`);
    if (animasyon) {
      rozet.classList.remove("zipla");
      void rozet.offsetWidth;            // animasyonu yeniden başlatmak için
      rozet.classList.add("zipla");
    }
  });
}

function ortakOzellikleriBaslat() {
  temaBaslat();
  menuBaslat();
  aktifLinkiIsaretle();
  favoriRozetiniGuncelle();

  document.querySelectorAll("[data-yil]").forEach((s) => { s.textContent = new Date().getFullYear(); });

  const yukari = document.getElementById("yukariDugme");
  if (yukari) {
    window.addEventListener("scroll", () => {
      yukari.classList.toggle("gorunur", window.scrollY > 500);
    }, { passive: true });
    yukari.addEventListener("click", () => window.scrollTo({ top: 0 }));
  }
}

/** Bir yer için kart oluşturur (ana sayfa ve yerler sayfası ortak kullanır). */
function yerKartiOlustur(yer, kategoriAdi, detayAc) {
  const kart = el("article", { class: "kart", dataset: { id: yer.id } });

  const gorselKutu = el("div", { class: "kart-gorsel" });
  gorselKutu.append(el("img", { src: yer.gorsel, alt: `${yer.ad} için temsili illüstrasyon`, loading: "lazy", width: "640", height: "400" }));
  gorselKutu.append(el("span", { class: "etiket-rozet" }, kategoriAdi));
  if (yer.ucret === 0) gorselKutu.append(el("span", { class: "etiket-rozet ucretsiz" }, "Ücretsiz"));

  const govde = el("div", { class: "kart-govde" });
  govde.append(el("h3", {}, yer.ad));
  const meta = el("ul", { class: "kart-meta" });
  meta.append(el("li", {}, `📍 ${yer.semt} · ${yer.yaka}`));
  meta.append(el("li", {}, `⏱ ${saatYaz(yer.sure)}`));
  meta.append(el("li", {}, `★ ${yer.puan.toFixed(1)}`));
  govde.append(meta, el("p", {}, yer.aciklama));

  const alt = el("div", { class: "kart-alt" });
  alt.append(el("span", { class: "fiyat" }, yer.ucret === 0 ? "Ücretsiz" : tl(yer.ucret)));
  const dugmeler = el("div", { class: "kart-dugmeler" });

  const favDugme = el("button", { type: "button", class: "fav-dugme", "aria-pressed": String(favoriMi(yer.id)) });
  favDugmeYazisi(favDugme, favoriMi(yer.id), yer.ad);
  favDugme.addEventListener("click", () => {
    const eklendi = favoriDegistir(yer.id);
    favDugmeYazisi(favDugme, eklendi, yer.ad);
    bildirimGoster(eklendi ? `“${yer.ad}” planına eklendi ♥` : `“${yer.ad}” plandan çıkarıldı`);
  });

  dugmeler.append(favDugme);
  if (detayAc) {
    const detay = el("button", { type: "button", class: "detay-dugme" }, "Detay");
    detay.addEventListener("click", () => detayAc(yer));
    dugmeler.append(detay);
  }
  alt.append(dugmeler);
  govde.append(alt);
  kart.append(gorselKutu, govde);
  return kart;
}

function favDugmeYazisi(dugme, secili, ad) {
  dugme.textContent = secili ? "♥ Planımda" : "♡ Ekle";
  dugme.setAttribute("aria-pressed", String(secili));
  dugme.setAttribute("aria-label", secili ? `${ad} planımdan çıkar` : `${ad} planıma ekle`);
}

/* ---------- 5. Ana sayfa ---------- */
function sayiyiSay(eleman, hedef, ondalik = 0) {
  const sure = 1200;
  const baslangic = performance.now();
  function adim(simdi) {
    const ilerleme = Math.min((simdi - baslangic) / sure, 1);
    const yumusak = 1 - Math.pow(1 - ilerleme, 3);
    eleman.textContent = (hedef * yumusak).toLocaleString("tr-TR", { minimumFractionDigits: ondalik, maximumFractionDigits: ondalik });
    if (ilerleme < 1) requestAnimationFrame(adim);
  }
  requestAnimationFrame(adim);
}

function karsilamaGoster() {
  const plan = depoOku(ANAHTAR.plan, null);
  const alan = document.getElementById("karsilama");
  if (!plan || !plan.ad || !alan) return;
  const ilkAd = plan.ad.split(" ")[0];
  alan.textContent = `Tekrar hoş geldin ${ilkAd}! Son planın: ${plan.gun} gün, ${plan.kisi} kişi, toplam ${tl(plan.toplam)}. Planına kaldığın yerden devam edebilirsin.`;
}

async function anaSayfaBaslat() {
  karsilamaGoster();
  const kutu = document.getElementById("oneCikanlar");
  const ipucuMetin = document.getElementById("ipucuMetin");
  const ipucuDugme = document.getElementById("ipucuDugme");

  try {
    const veri = await veriYukle();
    const yerler = veri.yerler;

    // İstatistikler: dizi metotlarıyla hesaplama
    const ucretsizSayisi = yerler.filter((y) => y.ucret === 0).length;
    const ortalamaPuan = yerler.reduce((top, y) => top + y.puan, 0) / yerler.length;
    const degerler = [yerler.length, ucretsizSayisi, veri.kategoriler.length, ortalamaPuan];
    const sayilar = document.querySelectorAll("#istatistikler .sayi");
    sayilar.forEach((s, i) => sayiyiSay(s, degerler[i], i === 3 ? 1 : 0));

    // Öne çıkanlar: puana göre sırala, ilk 3'ü al
    const enIyiler = [...yerler].sort((a, b) => b.puan - a.puan).slice(0, 3);
    kutu.replaceChildren();
    for (const yer of enIyiler) {
      const kategori = veri.kategoriler.find((k) => k.id === yer.kategori);
      kutu.append(yerKartiOlustur(yer, kategori ? kategori.ad : yer.kategori));
    }

    // Günün ipucu: aynı ipucu art arda gelmesin
    const ipuclari = veri.ipuclari;
    let sonIndeks = -1;
    const yeniIpucu = () => {
      let indeks;
      do {
        indeks = Math.floor(Math.random() * ipuclari.length);
      } while (indeks === sonIndeks && ipuclari.length > 1);
      sonIndeks = indeks;
      ipucuMetin.textContent = ipuclari[indeks];
      ipucuMetin.classList.remove("yeni");
      void ipucuMetin.offsetWidth;
      ipucuMetin.classList.add("yeni");
    };
    yeniIpucu();
    ipucuDugme.addEventListener("click", yeniIpucu);
  } catch (hata) {
    kutu.replaceChildren(hataKutusu(hata, () => location.reload()));
    ipucuMetin.textContent = "İstanbulkart ile toplu taşıma en ekonomik ulaşım yoludur.";
    ipucuDugme.disabled = true;
  }
}

/* ---------- 6. Gezilecek Yerler sayfası ---------- */
async function yerlerSayfasiBaslat() {
  const liste = document.getElementById("yerListesi");
  const bilgi = document.getElementById("sonucBilgi");
  const form = document.getElementById("filtreForm");
  const arama = document.getElementById("aramaKutusu");
  const yaka = document.getElementById("yakaSecim");
  const siralama = document.getElementById("siralamaSecim");
  const ucretsiz = document.getElementById("ucretsizSecim");
  const cipKutusu = document.getElementById("kategoriCipleri");

  let veri;
  try {
    veri = await veriYukle();
  } catch (hata) {
    bilgi.textContent = "";
    liste.replaceChildren(hataKutusu(hata, yerlerSayfasiBaslat));
    return;
  }

  const kategoriAdi = (id) => (veri.kategoriler.find((k) => k.id === id) || {}).ad || id;

  // Son kullanılan filtreleri Local Storage'dan geri yükle
  const varsayilanFiltre = { arama: "", yaka: "hepsi", siralama: "puan", ucretsiz: false, kategori: "hepsi" };
  const filtre = { ...varsayilanFiltre, ...depoOku(ANAHTAR.filtre, {}) };

  // Kategori çiplerini JSON'dan oluştur
  cipKutusu.querySelectorAll("[data-kategori]:not([data-kategori='hepsi'])").forEach((c) => c.remove());
  for (const kat of veri.kategoriler) {
    const sayi = veri.yerler.filter((y) => y.kategori === kat.id).length;
    cipKutusu.append(el("button", { type: "button", class: "cip", "aria-pressed": "false", dataset: { kategori: kat.id } }, `${kat.ikon} ${kat.ad} (${sayi})`));
  }

  function formuDoldur() {
    arama.value = filtre.arama;
    yaka.value = filtre.yaka;
    siralama.value = filtre.siralama;
    ucretsiz.checked = filtre.ucretsiz;
    cipKutusu.querySelectorAll(".cip").forEach((cip) => {
      const aktif = cip.dataset.kategori === filtre.kategori;
      cip.classList.toggle("aktif", aktif);
      cip.setAttribute("aria-pressed", String(aktif));
    });
  }

  /** Filtreleri uygular ve listeyi yeniden çizer. */
  function listele() {
    const aranan = kucukHarf(filtre.arama);

    let sonuc = veri.yerler.filter((yer) => {
      if (filtre.kategori !== "hepsi" && yer.kategori !== filtre.kategori) return false;
      if (filtre.yaka !== "hepsi" && yer.yaka !== filtre.yaka) return false;
      if (filtre.ucretsiz && yer.ucret > 0) return false;
      if (aranan) {
        const metin = kucukHarf(`${yer.ad} ${yer.semt} ${yer.aciklama} ${kategoriAdi(yer.kategori)}`);
        return metin.includes(aranan);
      }
      return true;
    });

    switch (filtre.siralama) {
      case "ucret-artan":
        sonuc.sort((a, b) => a.ucret - b.ucret);
        break;
      case "ucret-azalan":
        sonuc.sort((a, b) => b.ucret - a.ucret);
        break;
      case "ad":
        sonuc.sort((a, b) => a.ad.localeCompare(b.ad, "tr"));
        break;
      default:
        sonuc.sort((a, b) => b.puan - a.puan);
    }

    liste.replaceChildren();
    if (sonuc.length === 0) {
      liste.append(el("p", { class: "bos-sonuc" }, "Bu filtrelere uygun yer bulunamadı. Filtreleri değiştirmeyi deneyin. 🔍"));
    }
    for (const yer of sonuc) {
      liste.append(yerKartiOlustur(yer, kategoriAdi(yer.kategori), detayAc));
    }

    const ucretsizSayi = sonuc.filter((y) => y.ucret === 0).length;
    bilgi.textContent = `${sonuc.length} yer bulundu · ${ucretsizSayi} tanesi ücretsiz`;
    depoYaz(ANAHTAR.filtre, filtre);
  }

  // --- Olaylar ---
  let aramaZamanlayici;
  arama.addEventListener("input", () => {
    clearTimeout(aramaZamanlayici);              // her tuşta değil, yazma bitince ara
    aramaZamanlayici = setTimeout(() => {
      filtre.arama = arama.value.slice(0, 40);
      listele();
    }, 250);
  });
  yaka.addEventListener("change", () => { filtre.yaka = yaka.value; listele(); });
  siralama.addEventListener("change", () => { filtre.siralama = siralama.value; listele(); });
  ucretsiz.addEventListener("change", () => { filtre.ucretsiz = ucretsiz.checked; listele(); });

  // Olay delegasyonu: tek dinleyici ile tüm çipler
  cipKutusu.addEventListener("click", (olay) => {
    const cip = olay.target.closest(".cip");
    if (!cip) return;
    filtre.kategori = cip.dataset.kategori;
    formuDoldur();
    listele();
  });

  form.addEventListener("submit", (olay) => olay.preventDefault());
  form.addEventListener("reset", (olay) => {
    olay.preventDefault();
    Object.assign(filtre, varsayilanFiltre);
    formuDoldur();
    listele();
    bildirimGoster("Filtreler temizlendi");
  });

  // --- Detay penceresi (dialog) ---
  const modal = document.getElementById("detayModal");
  const modalFav = document.getElementById("modalFavDugme");
  let modaldakiYer = null;

  function detayAc(yer) {
    modaldakiYer = yer;
    document.getElementById("modalGorsel").src = yer.gorsel;
    document.getElementById("modalGorsel").alt = `${yer.ad} için temsili illüstrasyon`;
    document.getElementById("modalKategori").textContent = kategoriAdi(yer.kategori);
    document.getElementById("modalBaslik").textContent = yer.ad;
    document.getElementById("modalAciklama").textContent = yer.aciklama;
    document.getElementById("modalIpucu").textContent = yer.ipucu;
    const ozellikler = document.getElementById("modalOzellikler");
    ozellikler.replaceChildren(
      el("li", {}, `📍 ${yer.semt}`),
      el("li", {}, `🌍 ${yer.yaka} Yakası`),
      el("li", {}, `⏱ ${saatYaz(yer.sure)}`),
      el("li", {}, `★ ${yer.puan.toFixed(1)}`),
      el("li", {}, `🎟 ${yer.ucret === 0 ? "Ücretsiz" : tl(yer.ucret)}`)
    );
    modalFavYaz();
    modal.showModal();
  }

  function modalFavYaz() {
    const secili = favoriMi(modaldakiYer.id);
    modalFav.textContent = secili ? "♥ Planımdan çıkar" : "♡ Planıma ekle";
  }

  modalFav.addEventListener("click", () => {
    const eklendi = favoriDegistir(modaldakiYer.id);
    modalFavYaz();
    // Kart üzerindeki düğmeyi de güncelle
    const kartDugme = liste.querySelector(`.kart[data-id="${modaldakiYer.id}"] .fav-dugme`);
    if (kartDugme) favDugmeYazisi(kartDugme, eklendi, modaldakiYer.ad);
    bildirimGoster(eklendi ? "Planına eklendi ♥" : "Plandan çıkarıldı");
  });
  document.getElementById("modalKapat").addEventListener("click", () => modal.close());
  modal.addEventListener("click", (olay) => {
    if (olay.target === modal) modal.close();      // arka plana tıklayınca kapat
  });

  formuDoldur();
  listele();
}

/* ---------- 7. Gezi Planım sayfası ---------- */
async function planSayfasiBaslat() {
  const secilenListe = document.getElementById("secilenListe");
  const form = document.getElementById("planForm");
  const hataOzet = document.getElementById("hataOzet");
  const taslakBilgi = document.getElementById("taslakBilgi");
  const yemek = document.getElementById("yemek");
  const yemekCikti = document.getElementById("yemekCikti");
  const notlar = document.getElementById("notlar");
  const notSayac = document.getElementById("notSayac");

  let veri;
  try {
    veri = await veriYukle();
  } catch (hata) {
    secilenListe.replaceChildren(el("li", { class: "bos-durum" }));
    secilenListe.firstChild.append(hataKutusu(hata, () => location.reload()));
    document.getElementById("ulasimTablo").replaceChildren();
    form.querySelector("[type=submit]").disabled = true;
    return;
  }

  // --- Ulaşım tablosunu JSON'dan doldur ---
  const tablo = document.getElementById("ulasimTablo");
  tablo.replaceChildren();
  for (const satir of veri.ulasim) {
    const tr = el("tr");
    tr.append(el("th", { scope: "row" }, satir.arac), el("td", {}, tl(satir.tam)), el("td", {}, tl(satir.ogrenci)), el("td", {}, satir.aciklama));
    tablo.append(tr);
  }

  const seciliYerler = () => {
    const idler = favorileriGetir();
    return idler.map((id) => veri.yerler.find((y) => y.id === id)).filter(Boolean);
  };

  // --- Seçilen yerler listesi ---
  function secilenleriCiz() {
    const yerler = seciliYerler();
    secilenListe.replaceChildren();

    if (yerler.length === 0) {
      const li = el("li", { class: "bos-durum" }, "Henüz yer seçmedin. ");
      li.append(el("a", { href: "yerler.html" }, "Gezilecek yerlere göz at →"));
      secilenListe.append(li);
    }

    for (const yer of yerler) {
      const li = el("li");
      li.append(el("img", { src: yer.gorsel, alt: "", width: "56", height: "40" }));
      const bilgi = el("div", { class: "yer-bilgi" });
      bilgi.append(el("strong", {}, yer.ad), el("span", {}, `${yer.semt} · ${saatYaz(yer.sure)} · ${yer.ucret === 0 ? "Ücretsiz" : tl(yer.ucret)}`));
      const sil = el("button", { type: "button", class: "sil-dugme", "aria-label": `${yer.ad} plandan çıkar` }, "✕");
      sil.addEventListener("click", () => {
        favoriDegistir(yer.id);
        bildirimGoster(`“${yer.ad}” plandan çıkarıldı`);
        secilenleriCiz();
        if (!document.getElementById("sonucBolum").hidden) hesaplaVeGoster(false);
      });
      li.append(bilgi, sil);
      secilenListe.append(li);
    }

    const toplamUcret = yerler.reduce((t, y) => t + y.ucret, 0);
    const toplamSure = yerler.reduce((t, y) => t + y.sure, 0);
    document.getElementById("ozetUcret").textContent = tl(toplamUcret);
    document.getElementById("ozetSure").textContent = saatYaz(toplamSure);
  }

  document.getElementById("tumunuTemizle").addEventListener("click", () => {
    if (favorileriGetir().length === 0) return;
    if (confirm("Tüm seçili yerler plandan çıkarılsın mı?")) {
      depoYaz(ANAHTAR.favoriler, []);
      favoriRozetiniGuncelle(true);
      secilenleriCiz();
      bildirimGoster("Liste temizlendi");
    }
  });

  // --- Form yardımcıları ---
  const alanlar = ["adSoyad", "eposta", "gunSayisi", "kisiSayisi", "konaklama", "yemek", "toplamButce", "notlar"];

  function formVerisi() {
    const fd = new FormData(form);
    return {
      ad: String(fd.get("adSoyad") || "").trim().replace(/\s+/g, " "),
      eposta: String(fd.get("eposta") || "").trim(),
      gun: Number(fd.get("gunSayisi")),
      kisi: Number(fd.get("kisiSayisi")),
      konaklama: Number(fd.get("konaklama")),
      yemek: Number(fd.get("yemek")),
      ulasim: String(fd.get("ulasim") || "ogrenci"),
      butce: Number(fd.get("toplamButce")),
      notlar: String(fd.get("notlar") || "").trim(),
      onay: fd.get("onay") === "on"
    };
  }

  function formuDoldur(kayit) {
    for (const ad of alanlar) {
      if (kayit[ad] !== undefined) form.elements[ad].value = kayit[ad];
    }
    if (kayit.ulasim) {
      const radyo = form.querySelector(`input[name="ulasim"][value="${CSS.escape(kayit.ulasim)}"]`);
      if (radyo) radyo.checked = true;
    }
    yemekCikti.textContent = tl(Number(yemek.value));
    notSayac.textContent = notlar.value.length;
  }

  function alanHatasi(id, mesaj) {
    const giris = document.getElementById(id);
    const hataP = document.getElementById(`${id}Hata`);
    if (mesaj) giris.setAttribute("aria-invalid", "true");
    else if (giris.type !== "checkbox" && giris.value === "") giris.removeAttribute("aria-invalid");
    else giris.setAttribute("aria-invalid", "false");
    if (hataP) hataP.textContent = mesaj;
  }

  /** Form doğrulama: her alan için kural kontrolü yapar, hataları döndürür. */
  function dogrula(d) {
    const hatalar = [];
    const harfDeseni = /^[a-zA-ZçÇğĞıİöÖşŞüÜâÂîÎûÛ' .-]+$/;
    const epostaDeseni = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

    if (d.ad.length < 3) hatalar.push(["adSoyad", "Ad soyad en az 3 karakter olmalı."]);
    else if (!harfDeseni.test(d.ad)) hatalar.push(["adSoyad", "Ad soyad sadece harf içermeli."]);
    else if (d.ad.split(" ").length < 2) hatalar.push(["adSoyad", "Lütfen adınızı ve soyadınızı birlikte yazın."]);

    if (d.eposta && !epostaDeseni.test(d.eposta)) hatalar.push(["eposta", "Geçerli bir e-posta girin (ör. ad@ornek.com)."]);

    if (!Number.isInteger(d.gun) || d.gun < 1 || d.gun > 14) hatalar.push(["gunSayisi", "Gün sayısı 1 ile 14 arasında bir tam sayı olmalı."]);
    if (!Number.isInteger(d.kisi) || d.kisi < 1 || d.kisi > 10) hatalar.push(["kisiSayisi", "Kişi sayısı 1 ile 10 arasında olmalı."]);

    if (!d.butce || Number.isNaN(d.butce)) hatalar.push(["toplamButce", "Toplam bütçenizi girin."]);
    else if (d.butce < 100) hatalar.push(["toplamButce", "Bütçe en az 100 ₺ olmalı."]);
    else if (d.butce > 1000000) hatalar.push(["toplamButce", "Bütçe en fazla 1.000.000 ₺ olabilir."]);

    if (!d.onay) hatalar.push(["onay", "Devam etmek için bu kutuyu işaretleyin."]);
    return hatalar;
  }

  function hatalariGoster(hatalar) {
    const hataliAlanlar = hatalar.map((h) => h[0]);
    for (const id of ["adSoyad", "eposta", "gunSayisi", "kisiSayisi", "toplamButce", "onay"]) {
      const hata = hatalar.find((h) => h[0] === id);
      alanHatasi(id, hata ? hata[1] : "");
    }

    if (hatalar.length === 0) {
      hataOzet.hidden = true;
      return;
    }
    hataOzet.replaceChildren(el("strong", {}, `Formda ${hatalar.length} hata var:`));
    const ul = el("ul");
    for (const [id, mesaj] of hatalar) {
      const li = el("li");
      const link = el("a", { href: `#${id}` }, mesaj);
      link.addEventListener("click", (olay) => {
        olay.preventDefault();
        document.getElementById(id).focus();
      });
      li.append(link);
      ul.append(li);
    }
    hataOzet.append(ul);
    hataOzet.hidden = false;
    hataOzet.focus();
    document.getElementById(hataliAlanlar[0]).scrollIntoView({ block: "center" });
  }

  /** Bütçe hesabı: tüm iş mantığı burada. */
  function butceHesapla(d, yerler) {
    const geceSayisi = Math.max(d.gun - 1, 0);
    const metro = veri.ulasim.find((u) => u.arac.startsWith("Metro"));
    const taksi = veri.ulasim.find((u) => u.arac.startsWith("Taksi"));

    let ulasim;
    if (d.ulasim === "taksi") {
      const arabaSayisi = Math.ceil(d.kisi / TAKSI_KAPASITE);
      ulasim = d.gun * GUNLUK_TAKSI * taksi.tam * arabaSayisi;
    } else {
      const fiyat = d.ulasim === "ogrenci" ? metro.ogrenci : metro.tam;
      ulasim = d.gun * GUNLUK_TOPLU_TASIMA * fiyat * d.kisi;
    }

    const kalemler = [
      { ad: `Konaklama (${geceSayisi} gece × ${d.kisi} kişi)`, tutar: geceSayisi * d.konaklama * d.kisi },
      { ad: `Yemek (${d.gun} gün × ${d.kisi} kişi)`, tutar: d.gun * d.yemek * d.kisi },
      { ad: "Ulaşım", tutar: ulasim },
      { ad: `Müze / giriş ücretleri (${yerler.length} yer)`, tutar: yerler.reduce((t, y) => t + y.ucret, 0) * d.kisi }
    ];
    const toplam = kalemler.reduce((t, k) => t + k.tutar, 0);
    return { kalemler, toplam, kisiBasiGunluk: toplam / d.kisi / d.gun };
  }

  /** Seçilen yerleri günlere dağıtır: aynı yakadaki yerler yan yana gelsin diye önce sıralanır. */
  function rotaOlustur(gunSayisi, yerler) {
    const sirali = [...yerler].sort((a, b) => a.yaka.localeCompare(b.yaka) || a.semt.localeCompare(b.semt, "tr"));
    const gunler = [];
    for (let i = 0; i < gunSayisi; i++) gunler.push({ yerler: [], saat: 0 });
    const sigmayanlar = [];

    let gunIndeks = 0;
    for (const yer of sirali) {
      while (gunIndeks < gunSayisi && gunler[gunIndeks].saat + yer.sure > GUNLUK_GEZI_SAATI && gunler[gunIndeks].yerler.length > 0) {
        gunIndeks++;
      }
      if (gunIndeks >= gunSayisi) {
        sigmayanlar.push(yer);
        continue;
      }
      gunler[gunIndeks].yerler.push(yer);
      gunler[gunIndeks].saat += yer.sure;
    }
    return { gunler, sigmayanlar };
  }

  function sonucuGoster(d, yerler) {
    const sonuc = butceHesapla(d, yerler);
    const bolum = document.getElementById("sonucBolum");
    const panel = bolum.querySelector(".sonuc-panel");
    const kalan = d.butce - sonuc.toplam;
    const yuzde = Math.round((sonuc.toplam / d.butce) * 100);
    const asim = kalan < 0;

    // Mesaj
    const mesaj = document.getElementById("sonucMesaj");
    mesaj.replaceChildren(
      document.createTextNode(`${d.ad.split(" ")[0]}, ${d.gun} günlük ${d.kisi} kişilik gezinin tahmini maliyeti `),
      el("strong", {}, tl(sonuc.toplam)),
      document.createTextNode(asim
        ? `. Bütçeni ${tl(-kalan)} aşıyor 😬 Konaklama veya yemek bütçesini düşürmeyi deneyebilirsin.`
        : `. Bütçende ${tl(kalan)} kalıyor 🎉 Kişi başı günlük harcama: ${tl(sonuc.kisiBasiGunluk)}.`)
    );
    panel.classList.toggle("asim", asim);
    document.getElementById("butceDolum").style.width = `${Math.min(yuzde, 100)}%`;
    document.getElementById("butceYuzde").textContent = `Bütçenin %${yuzde} kadarı kullanılıyor (${tl(sonuc.toplam)} / ${tl(d.butce)}).`;

    // Harcama dağılımı
    const dagilim = document.getElementById("dagilimListe");
    dagilim.replaceChildren();
    for (const kalem of sonuc.kalemler) {
      const li = el("li");
      li.append(el("span", {}, kalem.ad), el("span", {}, tl(kalem.tutar)));
      dagilim.append(li);
    }
    const toplamLi = el("li", { class: "toplam" });
    toplamLi.append(el("span", {}, "Toplam"), el("span", {}, tl(sonuc.toplam)));
    dagilim.append(toplamLi);

    // Gün gün rota
    const rota = rotaOlustur(d.gun, yerler);
    const rotaListe = document.getElementById("rotaListe");
    rotaListe.replaceChildren();
    rota.gunler.forEach((gun, i) => {
      const li = el("li");
      li.append(el("strong", {}, `${i + 1}. Gün${gun.yerler.length ? ` · ${saatYaz(gun.saat)}` : ""}`));
      const metin = gun.yerler.length
        ? gun.yerler.map((y) => y.ad).join(" → ")
        : "Serbest gün: vapurla Boğaz turu ve sahilde yürüyüş öneriyoruz.";
      li.append(el("span", {}, metin));
      rotaListe.append(li);
    });
    if (rota.sigmayanlar.length > 0) {
      const li = el("li");
      li.append(el("strong", {}, "⚠ Zaman yetmedi"), el("span", {}, `${rota.sigmayanlar.map((y) => y.ad).join(", ")} için gün sayısını artırabilirsin.`));
      rotaListe.append(li);
    }
    if (d.notlar) {
      const li = el("li");
      li.append(el("strong", {}, "📝 Notun"), el("span", {}, d.notlar));
      rotaListe.append(li);
    }

    bolum.hidden = false;
    return sonuc;
  }

  /** Formu doğrular; geçerliyse hesaplar, gösterir ve Local Storage'a kaydeder. */
  function hesaplaVeGoster(odaklan = true) {
    const d = formVerisi();
    const hatalar = dogrula(d);
    hatalariGoster(odaklan ? hatalar : []);
    if (hatalar.length > 0) return false;

    const sonuc = sonucuGoster(d, seciliYerler());
    depoYaz(ANAHTAR.plan, {
      ad: d.ad, eposta: d.eposta, gunSayisi: d.gun, kisiSayisi: d.kisi, konaklama: d.konaklama,
      yemek: d.yemek, ulasim: d.ulasim, toplamButce: d.butce, notlar: d.notlar,
      gun: d.gun, kisi: d.kisi, toplam: sonuc.toplam, tarih: new Date().toISOString()
    });
    sessionStorage.removeItem(ANAHTAR.taslak);
    taslakBilgi.textContent = "";
    if (odaklan) {
      const baslik = document.getElementById("sonucBaslik");
      baslik.scrollIntoView({ block: "start" });
      baslik.focus({ preventScroll: true });
      bildirimGoster("Planın hesaplandı ve kaydedildi ✓");
    }
    return true;
  }

  // --- Form olayları ---
  form.addEventListener("submit", (olay) => {
    olay.preventDefault();
    hesaplaVeGoster(true);
  });

  // Yazarken taslağı Session Storage'a kaydet (sekme kapanınca silinir)
  form.addEventListener("input", (olay) => {
    if (olay.target === yemek) yemekCikti.textContent = tl(Number(yemek.value));
    if (olay.target === notlar) notSayac.textContent = notlar.value.length;
    if (olay.target.getAttribute("aria-invalid") === "true") alanHatasi(olay.target.id, "");

    const taslak = {};
    for (const ad of alanlar) taslak[ad] = form.elements[ad].value;
    taslak.ulasim = formVerisi().ulasim;
    depoYaz(ANAHTAR.taslak, taslak, sessionStorage);
    taslakBilgi.textContent = "✓ Taslak kaydedildi";
  });

  // Alan terk edilince tek alan doğrulaması (anlık geri bildirim)
  form.addEventListener("focusout", (olay) => {
    const id = olay.target.id;
    if (!["adSoyad", "eposta", "gunSayisi", "kisiSayisi", "toplamButce"].includes(id)) return;
    if (olay.target.value === "") return;
    const hata = dogrula(formVerisi()).find((h) => h[0] === id);
    alanHatasi(id, hata ? hata[1] : "");
  });

  form.addEventListener("reset", () => {
    setTimeout(() => {
      yemekCikti.textContent = tl(Number(yemek.value));
      notSayac.textContent = "0";
      hatalariGoster([]);
      form.querySelectorAll("[aria-invalid]").forEach((g) => g.removeAttribute("aria-invalid"));
      sessionStorage.removeItem(ANAHTAR.taslak);
      taslakBilgi.textContent = "";
    });
  });

  document.getElementById("yazdirDugme").addEventListener("click", () => window.print());

  // --- Başlangıç: taslak > kayıtlı plan > varsayılan ---
  secilenleriCiz();
  const taslak = depoOku(ANAHTAR.taslak, null, sessionStorage);
  const kayitliPlan = depoOku(ANAHTAR.plan, null);
  if (taslak) {
    formuDoldur(taslak);
    taslakBilgi.textContent = "↺ Taslak geri yüklendi";
  } else if (kayitliPlan) {
    formuDoldur(kayitliPlan);
    form.elements.onay.checked = true;
    hesaplaVeGoster(false);
    taslakBilgi.textContent = "↺ Kayıtlı planın yüklendi";
  } else {
    formuDoldur({});
  }
}

/* ---------- 8. Başlatma ---------- */
document.addEventListener("DOMContentLoaded", () => {
  ortakOzellikleriBaslat();

  const sayfa = document.body.dataset.page;
  if (sayfa === "anasayfa") anaSayfaBaslat();
  else if (sayfa === "yerler") yerlerSayfasiBaslat();
  else if (sayfa === "plan") planSayfasiBaslat();
});
