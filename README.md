# Testere Mekanizması Kinematik Simülatörü

Bu proje, özel tasarım bir **Krank-Sarkaç (Crank-Rocker) Testere Mekanizması** için geliştirilmiş etkileşimli bir kinematik analiz, simülasyon ve görselleştirme uygulamasıdır.

Uygulama, mekanizmanın boyutlarını canlı olarak değiştirmeye, hareketini yüksek performansla simüle etmeye, kinematik sınırları ve dalma derinliklerini analiz etmeye imkan tanır.

---

## 🚀 Başlangıç ve Çalıştırma

Proje **Vite**, **React** ve **TypeScript** üzerine kurulu hızlı bir yerel geliştirme ortamına sahiptir. Uygulamayı yerel makinenizde çalıştırmak için aşağıdaki adımları izleyin:

### 1. Gereksinimler
Sisteminizde **Node.js** (v18+) kurulu olmalıdır.

### 2. Bağımlılıkları Yükleme
Proje klasörünün içine girip terminalde aşağıdaki komutu çalıştırarak gerekli paketleri (React, Lucide, Tailwind, Vite) yükleyin:

```bash
npm install
```

### 3. Yerel Sunucuyu Başlatma
Geliştirme sunucusunu çalıştırmak için:

```bash
npm run dev
```

Sunucu başladıktan sonra terminalde gösterilen adresi (genellikle `http://localhost:5173`) tarayıcınızda açarak simülatörü kullanmaya başlayabilirsiniz.

### 4. Yayına Hazırlama (Build)
Uygulamayı optimize edilmiş statik dosyalar halinde derlemek için:

```bash
npm run build
```

---

## 📐 Mekanizma Geometrisi ve Değişkenler

Simülatörde ayarlanabilen mekanik parametreler ve anlamları şu şekildedir:

* **Krank Yarıçapı (r)**: Dönen giriş kolunun yarıçapı. (Yeşil kol)
* **Biyel Uzunluğu (l)**: Krankı sarkaç koluna bağlayan ara kol. (Mavi kol)
* **Pivot Konumu (dx, dy)**: Sarkacın sabit dönme merkezinin (O2) krank merkezine (O1) göre konumu.
* **Kovan Kolu (O2C)**: Sarkacın dönme merkezi (O2) ile testere bıçağının merkezi (C) arasındaki mesafe. (Turuncu kol)
* **Pim Ofseti (CB)**: Biyel kolunun sarkaca bağlandığı B noktası ile testere merkezi C arasındaki pim mesafesi. (Kırmızı kol)
* **Pim Açısı (Alfa)**: O2C kolu ile CB pim ekseni arasındaki sabit imalat açısı.
* **Bıçak Çapı (D)**: Dairesel testere bıçağının dış çapı.
* **Tabla Yüksekliği (TableY)**: Kesim tezgahının (0 referans çizgisi) dikey konumu.
* **Kılavuz Dayama Noktası (fenceX)**: Kesilecek malzemenin dayandığı dikey bariyerin yatay konumu.

---

## 🌟 Ana Özellikler

1. **Canlı Simülasyon**: Delta-time tabanlı, saniyede 60+ kare (FPS) akıcılıkta mekanik simülasyon. Ahşap bloğun kesim yörüngesine göre aşınması gerçek zamanlı olarak gösterilir.
2. **Teknik Şema (Blueprint)**: Boyutların ve mafsal etiketlerinin (O1, O2, A, B, C) kolayca analiz edilebileceği, boyut çizgilerini içeren şema görünümü.
3. **Strok Diyagramı**: Krank açısı (0-360°) değiştikçe testere dalma derinliğinin nasıl değiştiğini gösteren mühendislik grafiği.
4. **Hazır Şablonlar (Presets)**: Farklı makine tasarımlarına (Standart, Derin Dalma, Kompakt) tek tıkla geçiş imkanı.
5. **Ters Kinematik (IK)**: Malzemeyi belirli bir mm derinlikte kesmek için motorun kaç dereceye dönmesi gerektiğini otomatik hesaplayan IK motoru.
6. **Parametre Dışa Aktarma**: Ayarlarınızı kaybetmemek için tüm mekanik konfigürasyonunuzu tek tuşla **JSON** formatında indirme seçeneği.

---

## ⚡ Performans Optimizasyonları

Uygulamanın çizim motoru, tarayıcıda takılma veya gecikme (lag) yaşanmaması için özel olarak optimize edilmiştir:
* **React State Ayrıştırması**: Hızlı değişen motor açıları React state'i yerine `useRef` içinde tutulur. Bu sayede her animasyon karesinde tüm bileşenlerin gereksiz yere baştan derlenmesi (re-render) önlenir.
* **Doğrudan DOM Yazımı**: Kesim derinlikleri ve metrik göstergeleri, sanal DOM (Virtual DOM) kullanılmadan doğrudan DOM referansları üzerinden güncellenir.
* **Dinamik Auto-Fit**: Farklı ekran boyutlarında ve değişken kol uzunluklarında, mekanizmanın ekrandan taşmasını önlemek amacıyla ekranı otomatik ortalayan akıllı bir layout ölçekleme algoritması (`getFitLayout`) çalışır.
