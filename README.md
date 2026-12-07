# Gezi Rotası – İstanbul Gezi ve Bütçe Planlayıcı

**2416G2003 Web Tasarımı ve Programlama I – Dönem Projesi (2026-2027 Güz)**

İstanbul'da gezilecek yerleri keşfetmeye, favorileri seçmeye ve gezi bütçesini hesaplamaya yarayan, saf HTML5 + CSS3 + JavaScript ile yazılmış çok sayfalı bir web uygulaması. Hazır şablon ya da kütüphane kullanılmadı. Görseller (SVG) ve tanıtım videosu proje için özel olarak üretildi.

## Sayfalar

| Sayfa | İçerik |
|---|---|
| `index.html` – Ana Sayfa | Hero, JSON'dan hesaplanan istatistikler (sayaç animasyonu), "Nasıl çalışır" listesi, en yüksek puanlı 3 yer, altyazılı tanıtım videosu, örnek rota tablosu, rastgele günün ipucu, kayıtlı plana göre kişisel karşılama |
| `yerler.html` – Gezilecek Yerler | `data.json`'dan Fetch ile yüklenen 15 mekân kartı; arama, kategori çipleri, yaka filtresi, "sadece ücretsizler", sıralama; ♥ favoriye ekleme; `<dialog>` detay penceresi |
| `plan.html` – Gezi Planım | Seçilen yerler listesi (silme / tümünü temizleme), doğrulamalı bütçe formu, harcama dağılımı, bütçe çubuğu, gün gün otomatik rota, JSON'dan üretilen ulaşım ücret tablosu, yazdırma |

## Yönergedeki gereksinimler nerede?

| Gereksinim | Projede kullanım |
|---|---|
| **HTML semantik yapı** | Her sayfada `header`, `nav`, `main`, `section`, `article`, `footer`; başlık hiyerarşisi; `ul/ol/dl` listeleri; `table` (index ve plan); `form` (yerler ve plan); `video` + `track` altyazı; `figure/figcaption`; `dialog` |
| **Erişilebilirlik** | Tüm görsellerde `alt`, tüm form alanlarında `label`, "İçeriğe geç" linki, `aria-live`, `aria-pressed`, `aria-expanded`, `aria-invalid`, `aria-current`, klavye ile kullanım (Esc menüyü kapatır), `prefers-reduced-motion` |
| **CSS** | Tek dış dosya `style.css`; element (`body`, `h1`), class (`.kart`), id (`#hataOzet`, `#sonucMesaj`) seçicileri; CSS değişkenleri; box model, `border-radius`, `box-shadow`, gradyanlar, animasyonlar |
| **Responsive** | Flexbox ile tüm yerleşim; 960px, 760px, 420px media query'leri; mobil hamburger menü; yazdırma için `@media print` |
| **JavaScript temelleri** | Ayrı `script.js`; `let/const`, string/number/boolean/array/object, koşullar (`if`, `switch`, ternary), döngüler (`for`, `for...of`, `while`, `do...while`), 40+ fonksiyon |
| **DOM & event** | `click`, `input`, `change`, `submit`, `reset`, `focusout`, `keydown`, `scroll`; olay delegasyonu (kategori çipleri); `createElement`, `classList`, `dataset` |
| **Form doğrulama** | Ad soyad (harf + en az iki kelime), isteğe bağlı e-posta (regex), gün 1-14, kişi 1-10, bütçe aralığı, onay kutusu; alan altı hata mesajları + tıklanabilir hata özeti |
| **Dizi / nesne işleme** | `filter`, `map`, `reduce`, `sort`, `find`, `slice`; istatistik hesabı, bütçe hesabı, yerleri günlere dağıtan rota algoritması |
| **Fetch API + JSON** | `async/await` ile `data.json`; `response.ok` kontrolü, `try/catch`, kullanıcıya hata kutusu ve "Tekrar dene" düğmesi |
| **Local / Session Storage** | `localStorage`: tema, favoriler, son filtre seçimi, kaydedilen plan. `sessionStorage`: yazılırken otomatik kaydedilen form taslağı |
| **Güvenlik** | Kullanıcı girdisi DOM'a yalnızca `textContent` ile yazılır (`innerHTML` kullanılmaz, XSS denemesi metin olarak görünür); `maxlength` sınırları; kodda API anahtarı / parola yok |

## Çalıştırma

`fetch()` tarayıcı güvenliği nedeniyle `file://` adresinde çalışmaz. Projeyi bir yerel sunucuyla açın:

- **VS Code:** Live Server eklentisi → `index.html` üzerinde sağ tık → *Open with Live Server*
- **veya terminal:** proje klasöründe `python -m http.server 8000` → <http://localhost:8000>

Dosya `file://` ile açılırsa sayfa bunu algılar ve kullanıcıya açıklayıcı bir uyarı gösterir.

## Klasör yapısı

```
Istanbul_Gezi_Planlayici/
├── index.html          Ana sayfa
├── yerler.html         Gezilecek yerler
├── plan.html           Gezi planım + bütçe formu
├── style.css           Tüm sayfaların ortak stili
├── script.js           Tüm JavaScript
├── data.json           Mekân, kategori, ulaşım ve ipucu verisi
├── images/             Özgün SVG illüstrasyonlar ve logo
└── media/              Tanıtım videosu (mp4), poster ve Türkçe altyazı (vtt)
```

## Not

Ücretler öğrenci projesi için **temsili** değerlerdir.
