export const LANGUAGES = [
  { code: 'en', label: 'English', nativeLabel: 'English' },
  { code: 'hi', label: 'Hindi', nativeLabel: 'हिन्दी' },
  { code: 'mr', label: 'Marathi', nativeLabel: 'मराठी' },
];

const TRANSLATIONS = {
  en: {
    appName: 'BatchEcho',
    tagline: 'Last-Mile Offline CDSCO Recall Check',
    navLanding: 'Overview',
    navDashboard: 'Dashboard',
    navScan: 'Scan Medicine',
    navManual: 'Manual Check',
    navResult: 'Result',
    navShelf: 'Shelf Monitor',
    navAlerts: 'Alert Database',
    navBenchmark: 'Accuracy & Compare',
    navAdmin: 'Admin Panel',
    navSettings: 'Settings & Language',
    benchmarkSubtitle:
      'Evaluates how often each verification method misses a listed batch at a stated false-alarm rate, and compares Read-then-Fuzzy vs Closed-Set Multi-Field verification.',
    nextStepsTitle: 'Recommended Next Steps (Pharmacist / ASHA)',
    nextStepMatch1: 'Do NOT dispense this medicine to any patient or child.',
    nextStepMatch2: 'Segregate and label all strips/vials from this batch in a Quarantine bin immediately.',
    nextStepMatch3: 'Record the shelf location below so future audits track the quarantined stock.',
    nextStepMatch4: 'Cross-verify with CDSCO Public NSQ Portal and notify your distributor / Drug Inspector.',
    nextStepNear1: 'Hold dispensing until you physically verify every distinguishing character (0 vs O, 1 vs I/L, 5 vs S).',
    nextStepNear2: 'Compare Product Name, Manufacturer, and Expiry Date against the candidate record(s) below.',
    nextStepNear3: 'Click "Confirm & Check" if the physical characters match an alerted batch.',
    nextStepNotListed1: 'Remember: NOT LISTED does NOT mean the medicine is safe, genuine, or CDSCO-approved.',
    nextStepNotListed2: 'Check physical quality (unbroken seal, no particulate matter/cloudiness in vials, valid expiry).',
    nextStepNotListed3: 'Save the batch to Pharmacy Shelf Monitor so future monthly delta syncs auto-recheck it.',
    printQuarantineTag: 'Print Quarantine Tag',
    online: 'Online',
    offline: 'Offline Mode',
    syncNow: 'Sync Alerts',
    syncing: 'Syncing...',
    lastSync: 'Last Sync',
    neverSynced: 'Not Synced Yet',
    datasetVersion: 'Dataset',
    heroTitle: 'Offline Medicine Batch Verification Against Official CDSCO Quality Alerts',
    heroSubtitle:
      'BatchEcho equips last-mile pharmacists, rural clinics, and CHWs to verify medicine strips and vials against monthly CDSCO Not of Standard Quality (NSQ) alerts — even in complete airplane mode after initial synchronization.',
    dashboardSubtitle:
      'Local device readiness, CDSCO alert cache status, and recent pharmacy verification activity.',
    scanSubtitle:
      'Capture or upload medicine packaging to extract batch details via 100% offline Tesseract OCR or 2D barcodes. Always review uncertain characters before checking.',
    scanStep1: 'Capture or Upload Packaging',
    scanStep2: 'Review & Correct Extracted Fields',
    openCamera: 'Open Camera',
    stopCamera: 'Stop Camera',
    uploadImage: 'Upload Image',
    batchNumberLabel: 'Batch Number (Editable)',
    medicineNameLabel: 'Medicine Name (Optional, helps narrow near matches)',
    manufacturerLabel: 'Manufacturer',
    expiryLabel: 'Expiry Date',
    manualSubtitle:
      'Enter the printed Batch / Lot number from the medicine strip, bottle, or vial. Verification executes 100% locally against your cached IndexedDB snapshot.',
    shelfSubtitle:
      'Track stock by shelf location (A1, B2, C3). All saved batches auto-recheck whenever new alerts sync.',
    recheckOfflineBtn: 'Recheck All Offline',
    backupShelfBtn: 'Backup / Sync Shelf',
    exportCsvBtn: 'Export CSV Report',
    adminSubtitle:
      'Import future CDSCO NSQ monthly files (PDF.js / CSV / JSON), validate missing fields, and track dataset version history.',
    missingDatasetTitle: 'Local Alert Dataset Missing',
    missingDatasetDesc:
      'No CDSCO alert snapshot is stored in IndexedDB yet. Connect to the internet once and click "Sync Alerts" so offline verification works in airplane mode.',
    outdatedDatasetTitle: 'Local Alert Dataset May Be Outdated',
    outdatedDatasetDesc:
      'Your local dataset is older than the configured threshold. Sync when online to download new CDSCO alerts and automatically recheck saved pharmacy shelves.',
    offlineSyncBlocked:
      'You are offline. New alerts cannot be downloaded without internet. Local IndexedDB verification remains active.',
    totalAlerts: 'Alert Records Cached',
    savedBatches: 'Saved Shelf Batches',
    flaggedShelves: 'Flagged Shelves',
    recentChecks: 'Recent Verifications',
    quickScan: 'Scan Packaging (OCR)',
    quickManual: 'Manual Batch Check',
    outcomeMatch: 'ALERT MATCH — DO NOT DISPENSE',
    outcomeNearMatch: 'NEAR MATCH / UNCERTAIN — VERIFY MANUALLY',
    outcomeNotListed: 'NOT LISTED IN LOCAL ALERT SNAPSHOT',
    notListedDisclaimer:
      'IMPORTANT: NOT LISTED does NOT mean the medicine is safe, genuine, or CDSCO-approved. It only confirms no matching batch was found in your locally downloaded alert snapshot.',
    speakResult: 'Announce Result',
    stopVoice: 'Stop Voice',
    saveToShelf: 'Save to Pharmacy Shelf',
    verifyBatchBtn: 'Verify Batch Offline',
    voiceMatch:
      'Warning. Exact recall alert match found for batch {batch}. {medicine}. Quarantine this stock and do not dispense.',
    voiceNearMatch:
      'Caution. Near match or uncertain characters detected for batch {batch}. Compare carefully against alerted batch {nearBatch} before dispensing.',
    voiceNotListed:
      'Batch {batch} is not listed in your locally synced alert database. Remember, not listed does not guarantee the medicine is safe or approved.',
    voiceUncertainOcr:
      'OCR detected uncertain characters in the batch number. Please check the physical medicine strip and confirm each character manually.',
  },
  hi: {
    appName: 'BatchEcho',
    tagline: 'ऑफलाइन CDSCO दवा बैच जांच प्रणाली',
    navLanding: 'परिचय',
    navDashboard: 'डैशबोर्ड',
    navScan: 'दवा स्कैन करें',
    navManual: 'मैनुअल जांच',
    navResult: 'जांच परिणाम',
    navShelf: 'शेल्फ मॉनिटर',
    navAlerts: 'अलर्ट डेटाबेस',
    navBenchmark: 'सटीकता व तुलना',
    navAdmin: 'एडमिन पैनल',
    navSettings: 'सेटिंग्स व भाषा',
    benchmarkSubtitle:
      'यह जांचता है कि प्रत्येक विधि कितनी बार किसी सूचीबद्ध बैच को चूकती है (Miss Rate) बनाम गलत अलार्म दर (False-Alarm Rate), और Read-then-Fuzzy बनाम Closed-Set की तुलना करती है।',
    nextStepsTitle: 'आगे के आवश्यक कदम (फार्मासिस्ट / आशा कार्यकर्ता)',
    nextStepMatch1: 'यह दवा किसी भी मरीज या बच्चे को बिल्कुल न दें।',
    nextStepMatch2: 'इस बैच के सभी पैकेट तुरंत क्वारंटाइन बॉक्स में अलग रखें और लेबल लगाएं।',
    nextStepMatch3: 'नीचे शेल्फ स्थान सहेजें ताकि ऑडिट में इसका रिकॉर्ड रहे।',
    nextStepMatch4: 'आधिकारिक CDSCO पोर्टल पर पुष्टि करें और डिस्ट्रीब्यूटर / ड्रग इंस्पेक्टर को सूचित करें।',
    nextStepNear1: 'जब तक पैकेट के अक्षर (0 बनाम O, 1 बनाम I/L, 5 बनाम S) स्वयं न जांच लें, दवा न दें।',
    nextStepNear2: 'नीचे दिए गए संभावित अलर्ट से दवा का नाम, निर्माता और एक्सपायरी मिलाएं।',
    nextStepNear3: 'यदि पैकेट के अक्षर अलर्ट बैच से मेल खाते हैं तो "Confirm & Check" दबाएं।',
    nextStepNotListed1: 'ध्यान रखें: सूची में न होने का अर्थ दवा का सुरक्षित या अनुमोदित होना नहीं है।',
    nextStepNotListed2: 'दवा की भौतिक जांच करें (सील टूटी न हो, शीशी में कण या धुंधलापन न हो, एक्सपायरी सही हो)।',
    nextStepNotListed3: 'बैच को शेल्फ मॉनिटर में सहेजें ताकि भविष्य के डेल्टा सिंक पर यह अपने आप दोबारा जांचा जाए।',
    printQuarantineTag: 'क्वारंटाइन टैग प्रिंट करें',
    online: 'ऑनलाइन',
    offline: 'ऑफलाइन मोड',
    syncNow: 'अलर्ट सिंक करें',
    syncing: 'सिंक हो रहा है...',
    lastSync: 'अंतिम सिंक',
    neverSynced: 'अभी सिंक नहीं हुआ',
    datasetVersion: 'डेटासेट',
    heroTitle: 'आधिकारिक CDSCO गुणवत्ता अलर्ट के विरुद्ध ऑफलाइन दवा बैच जांच',
    heroSubtitle:
      'BatchEcho ग्रामीण फार्मासिस्ट और स्वास्थ्यकर्मियों को प्रारंभिक सिंक के बाद बिना इंटरनेट के भी दवा स्ट्रिप और शीशी के बैच नंबर जांचने में सक्षम बनाता है।',
    dashboardSubtitle: 'डिवाइस ऑफलाइन तैयारी, CDSCO अलर्ट कैश स्थिति और हाल की जांच।',
    scanSubtitle:
      'ऑफलाइन Tesseract OCR या 2D बारकोड से बैच विवरण निकालने के लिए पैकेट की फोटो लें या अपलोड करें। अस्पष्ट अंक हमेशा स्वयं जांचें।',
    scanStep1: 'पैकेट की फोटो लें या अपलोड करें',
    scanStep2: 'निकाले गए विवरण जांचें व सुधारें',
    openCamera: 'कैमरा खोलें',
    stopCamera: 'कैमरा बंद करें',
    uploadImage: 'फोटो अपलोड करें',
    batchNumberLabel: 'बैच नंबर (संपादन योग्य)',
    medicineNameLabel: 'दवा का नाम (वैकल्पिक)',
    manufacturerLabel: 'निर्माता कंपनी',
    expiryLabel: 'एक्सपायरी तिथि',
    manualSubtitle:
      'दवा स्ट्रिप या बोतल पर छपा बैच नंबर दर्ज करें। जांच 100% आपके डिवाइस के स्थानीय IndexedDB डेटा पर चलती है।',
    shelfSubtitle:
      'शेल्फ स्थान (A1, B2, C3) के अनुसार स्टॉक सहेजें। नए अलर्ट सिंक होने पर सभी शेल्फ अपने आप दोबारा जांचे जाते हैं।',
    recheckOfflineBtn: 'सभी शेल्फ ऑफलाइन जांचें',
    backupShelfBtn: 'शेल्फ बैकअप सिंक',
    exportCsvBtn: 'CSV रिपोर्ट डाउनलोड करें',
    adminSubtitle:
      'भविष्य के CDSCO मासिक अलर्ट (PDF.js / CSV / JSON) अपलोड करें, अधूरे फील्ड जांचें और वर्जन इतिहास देखें।',
    missingDatasetTitle: 'स्थानीय अलर्ट डेटासेट उपलब्ध नहीं है',
    missingDatasetDesc:
      'इस डिवाइस के IndexedDB में अभी कोई CDSCO अलर्ट डेटा सहेजा नहीं गया है। कृपया इंटरनेट से जुड़कर "अलर्ट सिंक करें" दबाएं।',
    outdatedDatasetTitle: 'स्थानीय अलर्ट डेटासेट पुराना हो सकता है',
    outdatedDatasetDesc:
      'आपका सहेजा गया डेटासेट निर्धारित दिनों से पुराना है। नए अलर्ट डाउनलोड करने और शेल्फ स्टॉक दोबारा जांचने के लिए ऑनलाइन होने पर सिंक करें।',
    offlineSyncBlocked:
      'आप ऑफलाइन हैं। इंटरनेट के बिना नए अलर्ट डाउनलोड नहीं किए जा सकते। सहेजे गए डेटा पर ऑफलाइन जांच चालू है।',
    totalAlerts: 'सहेजे गए अलर्ट रिकॉर्ड',
    savedBatches: 'शेल्फ में सहेजे बैच',
    flaggedShelves: 'चिह्नित शेल्फ',
    recentChecks: 'हाल की जांच',
    quickScan: 'पैकेट स्कैन करें (OCR)',
    quickManual: 'मैनुअल बैच जांच',
    outcomeMatch: 'अलर्ट मैच — दवा न दें (क्वारंटाइन करें)',
    outcomeNearMatch: 'मिलता-जुलता बैच / अस्पष्ट अंक — स्वयं जांचें',
    outcomeNotListed: 'स्थानीय अलर्ट सूची में नहीं मिला',
    notListedDisclaimer:
      'महत्वपूर्ण: "सूची में नहीं" होने का अर्थ यह बिल्कुल नहीं है कि दवा सुरक्षित, असली या CDSCO द्वारा अनुमोदित है। यह केवल आपके डाउनलोड किए गए डेटा में मिलान न होने की सूचना है।',
    speakResult: 'परिणाम सुनें',
    stopVoice: 'आवाज़ रोकें',
    saveToShelf: 'फार्मेसी शेल्फ में सहेजें',
    verifyBatchBtn: 'ऑफलाइन बैच जांचें',
    voiceMatch:
      'चेतावनी। बैच नंबर {batch} आधिकारिक गुणवत्ता अलर्ट से मेल खाता है। {medicine}। इस स्टॉक को तुरंत अलग रखें और मरीज को न दें।',
    voiceNearMatch:
      'सावधानी। बैच {batch} में मिलते-जुलते या अस्पष्ट अक्षर मिले हैं। कृपया अलर्ट बैच {nearBatch} से पैकेट के अक्षरों का मिलान स्वयं करें।',
    voiceNotListed:
      'बैच {batch} आपके ऑफलाइन अलर्ट डेटाबेस में नहीं मिला। ध्यान रहे, सूची में न होना दवा के सुरक्षित होने की गारंटी नहीं है।',
    voiceUncertainOcr:
      'स्कैन किए गए बैच नंबर में कुछ अक्षर अस्पष्ट हैं। कृपया दवाई के पैकेट से देखकर अंकों की पुष्टि करें।',
  },
  mr: {
    appName: 'BatchEcho',
    tagline: 'ऑफलाइन CDSCO औषध बॅच तपासणी प्रणाली',
    navLanding: 'माहिती',
    navDashboard: 'डॅशबोर्ड',
    navScan: 'औषध स्कॅन करा',
    navManual: 'मॅन्युअल तपासणी',
    navResult: 'तपासणी निकाल',
    navShelf: 'शेल्फ मॉनिटर',
    navAlerts: 'अलर्ट डेटाबेस',
    navBenchmark: 'अचूकता व तुलना',
    navAdmin: 'अ‍ॅडमिन पॅनेल',
    navSettings: 'सेटिंग्ज व भाषा',
    benchmarkSubtitle:
      'प्रत्येक तपासणी पद्धत किती वेळा सूचीबद्ध बॅच चुकवते (Miss Rate) विरुद्ध चुकीचा अलार्म दर (False-Alarm Rate) दाखवते आणि Read-then-Fuzzy विरुद्ध Closed-Set तुलना करते.',
    nextStepsTitle: 'पुढील आवश्यक पावले (फार्मासिस्ट / आशा सेविका)',
    nextStepMatch1: 'हे औषध कोणत्याही रुग्णाला किंवा मुलाला देऊ नका.',
    nextStepMatch2: 'या बॅचचे सर्व पाकीट तात्काळ क्वारंटाइन डब्यात वेगळे ठेवा आणि लेबल लावा.',
    nextStepMatch3: 'पुढील ऑडिटसाठी खाली शेल्फ क्रमांक सेव्ह करा.',
    nextStepMatch4: 'अधिकृत CDSCO पोर्टलवर खात्री करा आणि वितरक / औषध निरीक्षकांना कळवा.',
    nextStepNear1: 'पाकिटावरील प्रत्येक अक्षर (0 विरुद्ध O, 1 विरुद्ध I/L, 5 विरुद्ध S) स्वतः तपासेपर्यंत औषध देऊ नका.',
    nextStepNear2: 'खालील संभाव्य अलर्टशी औषधाचे नाव, उत्पादक आणि एक्स्पायरी तारीख तपासा.',
    nextStepNear3: 'पाकिटावरील अक्षरे अलर्ट बॅचशी जुळत असल्यास "Confirm & Check" वर क्लिक करा.',
    nextStepNotListed1: 'लक्षात ठेवा: यादीत नसणे म्हणजे औषध सुरक्षित किंवा मंजूर आहे असे नाही.',
    nextStepNotListed2: 'औषधाची प्रत्यक्ष तपासणी करा (सील तुटलेले नसावे, बाटलीत कण किंवा गढूळपणा नसावा, एक्स्पायरी तपासा).',
    nextStepNotListed3: 'बॅच शेल्फ मॉनिटरमध्ये सेव्ह करा जेणेकरून पुढील डेल्टा सिंकनंतर तो आपोआप तपासला जाईल.',
    printQuarantineTag: 'क्वारंटाइन टॅग प्रिंट करा',
    online: 'ऑनलाइन',
    offline: 'ऑफलाइन मोड',
    syncNow: 'अलर्ट सिंक करा',
    syncing: 'सिंक होत आहे...',
    lastSync: 'शेवटचे सिंक',
    neverSynced: 'अद्याप सिंक नाही',
    datasetVersion: 'डेटासेट',
    heroTitle: 'अधिकृत CDSCO गुणवत्ता अलर्टविरुद्ध ऑफलाइन औषध बॅच तपासणी',
    heroSubtitle:
      'BatchEcho ग्रामीण फार्मासिस्ट आणि आरोग्य कर्मचाऱ्यांना पहिल्या सिंकनंतर इंटरनेटशिवायही औषधांच्या बॅच क्रमांकांची तपासणी करण्यास मदत करते.',
    dashboardSubtitle: 'डिव्हाइसची ऑफलाइन तयारी, CDSCO अलर्ट स्थिती आणि अलीकडील तपासण्या.',
    scanSubtitle:
      'ऑफलाइन Tesseract OCR किंवा 2D बारकोडद्वारे बॅच तपशील काढण्यासाठी पॅकेजचा फोटो घ्या किंवा अपलोड करा. अस्पष्ट अक्षरे नेहमी स्वतः तपासा.',
    scanStep1: 'पॅकेजचा फोटो घ्या किंवा अपलोड करा',
    scanStep2: 'काढलेला तपशील तपासा व दुरुस्त करा',
    openCamera: 'कॅमेरा उघडा',
    stopCamera: 'कॅमेरा बंद करा',
    uploadImage: 'फोटो अपलोड करा',
    batchNumberLabel: 'बॅच क्रमांक (संपादन करण्यायोग्य)',
    medicineNameLabel: 'औषधाचे नाव (पर्यायी)',
    manufacturerLabel: 'उत्पादक कंपनी',
    expiryLabel: 'एक्स्पायरी तारीख',
    manualSubtitle:
      'औषधाच्या पट्टीवरील बॅच क्रमांक प्रविष्ट करा. तपासणी 100% तुमच्या डिव्हाइसवरील स्थानिक IndexedDB वर चालते.',
    shelfSubtitle:
      'शेल्फ क्रमांकानुसार (A1, B2, C3) साठा सेव्ह करा. नवीन अलर्ट सिंक झाल्यावर सर्व शेल्फ आपोआप पुन्हा तपासले जातात.',
    recheckOfflineBtn: 'सर्व शेल्फ ऑफलाइन तपासा',
    backupShelfBtn: 'शेल्फ बॅकअप सिंक',
    exportCsvBtn: 'CSV अहवाल डाउनलोड करा',
    adminSubtitle:
      'पुढील CDSCO मासिक अलर्ट (PDF.js / CSV / JSON) अपलोड करा, अपूर्ण माहिती तपासा आणि आवृत्ती इतिहास पहा.',
    missingDatasetTitle: 'स्थानिक अलर्ट डेटासेट उपलब्ध नाही',
    missingDatasetDesc:
      'या डिव्हाइसवर अद्याप CDSCO अलर्ट डेटा सेव्ह केलेला नाही. ऑफलाइन तपासणीसाठी कृपया इंटरनेटवर "अलर्ट सिंक करा" वर क्लिक करा.',
    outdatedDatasetTitle: 'स्थानिक अलर्ट डेटासेट जुना असू शकतो',
    outdatedDatasetDesc:
      'तुमचा स्थानिक डेटासेट जुना झाला आहे. नवीन अलर्ट डाउनलोड करण्यासाठी आणि शेल्फ साठा पुन्हा तपासण्यासाठी ऑनलाइन असताना सिंक करा.',
    offlineSyncBlocked:
      'तुम्ही ऑफलाइन आहात. इंटरनेटशिवाय नवीन अलर्ट डाउनलोड करता येत नाहीत. स्थानिक डेटावर तपासणी सुरू आहे.',
    totalAlerts: 'सेव्ह केलेले अलर्ट',
    savedBatches: 'शेल्फवरील बॅचेस',
    flaggedShelves: 'धोकादायक शेल्फ',
    recentChecks: 'अलीकडील तपासण्या',
    quickScan: 'पॅकेज स्कॅन करा (OCR)',
    quickManual: 'मॅन्युअल बॅच तपासणी',
    outcomeMatch: 'अलर्ट जुळला — औषध देऊ नका',
    outcomeNearMatch: 'जवळपास जुळणारा बॅच / अस्पष्ट अक्षरे — खात्री करा',
    outcomeNotListed: 'स्थानिक अलर्ट यादीत आढळले नाही',
    notListedDisclaimer:
      'महत्त्वाचे: "यादीत नाही" म्हणजे औषध सुरक्षित, अस्सल किंवा CDSCO मंजूर आहे असा अर्थ होत नाही. ते फक्त तुमच्या डाउनलोड केलेल्या डेटासेटमध्ये आढळले नाही.',
    speakResult: 'निकाल ऐका',
    stopVoice: 'आवाज थांबवा',
    saveToShelf: 'फार्मसी शेल्फवर सेव्ह करा',
    verifyBatchBtn: 'ऑफलाइन बॅच तपासा',
    voiceMatch:
      'सावधान. बॅच क्रमांक {batch} गुणवत्ता अलर्टशी जुळतो. {medicine}. हा साठा वेगळा ठेवा आणि रुग्णाला देऊ नका.',
    voiceNearMatch:
      'लक्ष द्या. बॅच {batch} मध्ये जवळपास जुळणारे किंवा अस्पष्ट अक्षरे आहेत. कृपया अलर्ट बॅच {nearBatch} शी पॅकेटवरून खात्री करा.',
    voiceNotListed:
      'बॅच {batch} तुमच्या ऑफलाइन अलर्ट डेटाबेसमध्ये आढळला नाही. लक्षात ठेवा, यादीत नसणे म्हणजे औषध सुरक्षित असल्याची खात्री नाही.',
    voiceUncertainOcr:
      'स्कॅन केलेल्या बॅच क्रमांकातील काही अक्षरे अस्पष्ट आहेत. कृपया औषधाच्या पॅकेटवरून अचूक अक्षरे तपासा.',
  },
};

export function createTranslator(lang = 'en') {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;
  return function t(key, vars = {}) {
    let template = dict[key] ?? TRANSLATIONS.en[key] ?? key;
    for (const [k, v] of Object.entries(vars)) {
      template = template.replaceAll(`{${k}}`, String(v ?? ''));
    }
    return template;
  };
}
