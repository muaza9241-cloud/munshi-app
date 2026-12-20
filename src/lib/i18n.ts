import type { Language, ShopRole } from "@/types/munshi";
import { formatPkr } from "@/lib/money";

export const LANGUAGE_LABELS: Record<Language, { short: string; name: string; dir: "ltr" | "rtl" }> = {
  roman_ur: { short: "Roman", name: "Roman Urdu", dir: "ltr" },
  ur: { short: "اردو", name: "اردو", dir: "rtl" },
  en: { short: "EN", name: "English", dir: "ltr" },
};

export interface Dictionary {
  appName: string;
  tagline: string;
  disclaimer: string;
  privacyNote: string;
  nav: {
    khata: string;
    sales: string;
    stock: string;
    purchases: string;
    reports: string;
    closing: string;
    settings: string;
    addCustomer: string;
    signOut: string;
    syncNow: string;
    more: string;
  };
  roles: {
    owner: string;
    manager: string;
    helper: string;
    helperRestricted: string;
    recordedBy: string;
  };
  status: {
    online: string;
    offline: string;
    demoMode: string;
    pendingChanges: string;
    allSynced: string;
    syncing: string;
  };
  auth: {
    title: string;
    subtitle: string;
    emailLabel: string;
    passwordLabel: string;
    signInBtn: string;
    signUpBtn: string;
    switchToSignUp: string;
    switchToSignIn: string;
    demoBtn: string;
    demoHint: string;
    supabaseMissing: string;
    checkEmail: string;
  };
  onboarding: {
    title: string;
    subtitle: string;
    shopNameLabel: string;
    shopNamePlaceholder: string;
    ownerNameLabel: string;
    ownerNamePlaceholder: string;
    phoneLabel: string;
    cityLabel: string;
    cityPlaceholder: string;
    defaultLimitLabel: string;
    languageLabel: string;
    submitBtn: string;
    saving: string;
  };
  dashboard: {
    totalReceivable: string;
    activeDebtors: string;
    overdueCount: string;
    searchPlaceholder: string;
    filterAll: string;
    filterDebtors: string;
    filterOverdue: string;
    topDebtorsTitle: string;
    overdueTitle: string;
    allCustomersTitle: string;
    noCustomers: string;
    addFirstCustomer: string;
    settled: string;
    advance: string;
    overdueBadge: string;
    overLimitBadge: string;
    daysOverdue: string;
    tapToOpen: string;
    todaySale: string;
    todayProfit: string;
    cashInHand: string;
    whatsappReminderBtn: string;
    paymentReceivedBtn: string;
    paymentModalTitle: string;
    paymentFullBtn: string;
    sortLabel: string;
    sortHighestUdhaar: string;
    sortOldestDue: string;
    sortNameAz: string;
  };
  customerModal: {
    title: string;
    nameLabel: string;
    namePlaceholder: string;
    phoneLabel: string;
    phonePlaceholder: string;
    addressLabel: string;
    creditLimitLabel: string;
    creditLimitOptionalHint: string;
    dueDaysLabel: string;
    notesLabel: string;
    saveBtn: string;
    cancelBtn: string;
  };
  customerDetail: {
    backToKhata: string;
    currentBalance: string;
    totalUdhaar: string;
    totalPaid: string;
    creditLimit: string;
    limitWarningTitle: string;
    limitWarningBody: string;
    willCrossLimitTitle: string;
    willCrossLimitBody: string;
    editLimitBtn: string;
    saveLimitBtn: string;
    noLimitSet: string;
    overdueWarning: string;
    addUdhaarBtn: string;
    addPaymentBtn: string;
    amountLabel: string;
    quickAmounts: string;
    noteLabel: string;
    notePlaceholderUdhaar: string;
    notePlaceholderPayment: string;
    dueDateLabel: string;
    confirmSaveBtn: string;
    cancelBtn: string;
    ledgerHistoryTitle: string;
    noEntries: string;
    udhaarBadge: string;
    paymentBadge: string;
    voidedBadge: string;
    voidBtn: string;
    voidTitle: string;
    voidReasonLabel: string;
    voidReasonPlaceholder: string;
    voidConfirmBtn: string;
    voidReasonRequired: string;
    whatsappTitle: string;
    whatsappDesc: string;
    whatsappOpenBtn: string;
    whatsappNoPhone: string;
    editTemplateHint: string;
    invalidAmount: string;
  };
  barcode: {
    scanBtn: string;
    modalTitle: string;
    cameraHint: string;
    unsupportedHint: string;
    manualLabel: string;
    manualPlaceholder: string;
    useCodeBtn: string;
    closeBtn: string;
  };
  stock: {
    title: string;
    addItemBtn: string;
    editItemTitle: string;
    lowStockTitle: string;
    lowStockCount: string;
    allCategories: string;
    searchPlaceholder: string;
    nameLabel: string;
    nameUrduLabel: string;
    categoryLabel: string;
    barcodeLabel: string;
    unitLabel: string;
    buyPriceLabel: string;
    sellPriceLabel: string;
    stockQtyLabel: string;
    reorderLabel: string;
    saveItemBtn: string;
    adjustBtn: string;
    adjustTitle: string;
    addStockOption: string;
    adjustStockOption: string;
    qtyLabel: string;
    reasonLabel: string;
    saveAdjustBtn: string;
    buyPriceHidden: string;
    lowBadge: string;
    noItems: string;
    recentMovements: string;
  };
  sales: {
    title: string;
    searchOrScan: string;
    cartTitle: string;
    emptyCart: string;
    qtyLabel: string;
    subtotal: string;
    discountLabel: string;
    total: string;
    cashMode: string;
    udhaarMode: string;
    selectCustomer: string;
    chooseCustomerPrompt: string;
    completeSaleBtn: string;
    receiptTitle: string;
    printBtn: string;
    whatsappShareBtn: string;
    newSaleBtn: string;
    recentSalesTitle: string;
    inStock: string;
    outOfStock: string;
  };
  purchases: {
    title: string;
    newPurchaseBtn: string;
    addSupplierBtn: string;
    supplierBalancesTitle: string;
    selectSupplier: string;
    chooseSupplierPrompt: string;
    addLineItem: string;
    qtyLabel: string;
    unitBuyPriceLabel: string;
    invoiceLabel: string;
    paymentCash: string;
    paymentUdhaar: string;
    savePurchaseBtn: string;
    paySupplierBtn: string;
    paymentAmountLabel: string;
    recentPurchasesTitle: string;
    supplierNameLabel: string;
    supplierCompanyLabel: string;
    supplierPhoneLabel: string;
    saveSupplierBtn: string;
    payableLabel: string;
    settledLabel: string;
  };
  reports: {
    title: string;
    daily: string;
    weekly: string;
    monthly: string;
    totalSales: string;
    cogs: string;
    grossProfit: string;
    expenses: string;
    netProfit: string;
    chartTitle: string;
    profitNoteTitle: string;
    profitNoteBody: string;
    printReportBtn: string;
    addExpenseTitle: string;
    categoryLabel: string;
    catRent: string;
    catElectricity: string;
    catSalary: string;
    catOther: string;
    amountLabel: string;
    noteLabel: string;
    dateLabel: string;
    saveExpenseBtn: string;
    topItemsTitle: string;
    lowMarginTitle: string;
    recentExpensesTitle: string;
    soldQty: string;
    marginPct: string;
    noData: string;
  };
  closing: {
    title: string;
    dateLabel: string;
    cashSalesIn: string;
    udhaarGiven: string;
    paymentsReceived: string;
    cashExpensesOut: string;
    cashPurchasesOut: string;
    netCashInDrawer: string;
    lowStockAlerts: string;
    allStockHealthy: string;
    shareWhatsappBtn: string;
    printClosingBtn: string;
  };
  settings: {
    title: string;
    teamTitle: string;
    demoRoleTitle: string;
    demoRoleDesc: string;
    activeUserLabel: string;
    addMemberTitle: string;
    memberNameLabel: string;
    memberPhoneLabel: string;
    memberRoleLabel: string;
    addMemberBtn: string;
    permissionsTitle: string;
    permOwner: string;
    permManager: string;
    permHelper: string;
    backupTitle: string;
    backupDesc: string;
    exportCustomers: string;
    exportLedger: string;
    exportItems: string;
    exportSales: string;
    voiceThresholdLabel: string;
    saveThresholdBtn: string;
    auditLogTitle: string;
    auditLogEmpty: string;
  };
  voice: {
    buttonLabel: string;
    title: string;
    subtitle: string;
    tapToSpeak: string;
    listening: string;
    thinking: string;
    inputPlaceholder: string;
    sendBtn: string;
    confirmYes: string;
    confirmNo: string;
    speakAgain: string;
    extraConfirmTitle: string;
    extraConfirmPrompt: string;
    extraConfirmBtn: string;
    undoBtn: string;
    undoneDone: string;
    beforeLabel: string;
    afterLabel: string;
    udhaarAction: string;
    paymentAction: string;
    stockAction: string;
    muteVoice: string;
    unmuteVoice: string;
    micUnsupported: string;
  };
  landing: {
    badge: string;
    heroTitle: string;
    heroSubtext: string;
    ctaPrimary: string;
    ctaOpenApp: string;
    ctaLogin: string;
    heroImgAlt: string;
    featuresTitle: string;
    features: { title: string; desc: string }[];
    howTitle: string;
    steps: { title: string; desc: string }[];
    faqTitle: string;
    faqs: { q: string; a: string }[];
    contactTitle: string;
    contactDesc: string;
    contactWhatsappBtn: string;
  };
}

const romanUr: Dictionary = {
  appName: "Munshi",
  tagline: "Dukaan ka asaan udhaar aur hisaab",
  disclaimer:
    "Munshi sirf hisaab rakhne ke liye hai; yeh accounting, tax ya legal tool nahi hai.",
  privacyNote:
    "Aapka data aapki dukaan ke account mein mehfooz rehta hai aur bina internet ke phone mein bhi save hota hai.",
  nav: {
    khata: "Khata",
    sales: "Sale / POS",
    stock: "Stock",
    purchases: "Kharidari",
    reports: "Munafa / Kharch",
    closing: "Din Band",
    settings: "Team / Backup",
    addCustomer: "Naya Gahak",
    signOut: "Bahar Niklein",
    syncNow: "Sync Karein",
    more: "Mazeed",
  },
  roles: {
    owner: "Maalik (Owner)",
    manager: "Manager",
    helper: "Madadgar (Helper)",
    helperRestricted:
      "Helper role mein munafa, kharidari qeemat aur CSV export chhupa hua hai.",
    recordedBy: "Darj kiya:",
  },
  status: {
    online: "Online",
    offline: "Offline (Phone mein save ho raha hai)",
    demoMode: "Demo Mode (Farzi Data)",
    pendingChanges: "Internet aane par save ho jayega",
    allSynced: "Sab sync hai",
    syncing: "Sync ho raha hai...",
  },
  auth: {
    title: "Munshi mein Khush Amdeed",
    subtitle: "Apni kiryana dukaan ka udhaar khata shuru karein",
    emailLabel: "Email Address",
    passwordLabel: "Password",
    signInBtn: "Login Karein",
    signUpBtn: "Naya Account Banayein",
    switchToSignUp: "Naya account banana hai? Yahan dabaein",
    switchToSignIn: "Pehle se account hai? Login karein",
    demoBtn: "Demo Dukaan Chalayein (Bina Login)",
    demoHint: "Practice aur test ke liye farzi dukaan, stock, sales aur gahak load ho jayenge.",
    supabaseMissing:
      "Supabase keys set nahi hain — aap abhi bhi Demo Mode mein poori app offline chala sakte hain.",
    checkEmail: "Account ban gaya! Agar verification email aayi ho to confirm karein ya login karein.",
  },
  onboarding: {
    title: "Apni Dukaan Setup Karein",
    subtitle: "Sirf 1 minute mein aapka digital khata tayyar",
    shopNameLabel: "Dukaan ka Naam",
    shopNamePlaceholder: "Maslan: Bismillah Kiryana Store",
    ownerNameLabel: "Maalik ka Naam",
    ownerNamePlaceholder: "Maslan: Haji Rashid",
    phoneLabel: "Mobile / WhatsApp Number",
    cityLabel: "Shehar / Ilaka",
    cityPlaceholder: "Maslan: Lahore",
    defaultLimitLabel: "Aam Udhaar Had (Limit Rs)",
    languageLabel: "Zaban Chunein",
    submitBtn: "Khata Shuru Karein",
    saving: "Dukaan save ho rahi hai...",
  },
  dashboard: {
    totalReceivable: "Kul Lena Hai (Total Udhaar)",
    activeDebtors: "Udhaar Wale Gahak",
    overdueCount: "Late / Overdue",
    searchPlaceholder: "Gahak ka naam ya phone likhein...",
    filterAll: "Sab Gahak",
    filterDebtors: "Udhaar Baqi",
    filterOverdue: "Waqt Guzar Gaya",
    topDebtorsTitle: "Zyada Udhaar Wale",
    overdueTitle: "Jald Wasooli Karein (Overdue)",
    allCustomersTitle: "Saare Gahak",
    noCustomers: "Abhi koi gahak nahi mila.",
    addFirstCustomer: "Pehla Gahak Add Karein",
    settled: "Hisaab Clear",
    advance: "Advance Jama",
    overdueBadge: "Late",
    overLimitBadge: "Limit Paar",
    daysOverdue: "din late",
    tapToOpen: "Khata kholein",
    todaySale: "Aaj ki Sale",
    todayProfit: "Aaj ka Munafa",
    cashInHand: "Galle mein Cash",
    whatsappReminderBtn: "WhatsApp Reminder",
    paymentReceivedBtn: "Payment Received",
    paymentModalTitle: "Wasooli Darj Karein",
    paymentFullBtn: "Poora",
    sortLabel: "Tarteeb",
    sortHighestUdhaar: "Highest udhaar",
    sortOldestDue: "Oldest due",
    sortNameAz: "Name A-Z",
  },
  customerModal: {
    title: "Naya Gahak Add Karein",
    nameLabel: "Gahak ka Naam *",
    namePlaceholder: "Maslan: Bilal Chai Hotel",
    phoneLabel: "Phone / WhatsApp",
    phonePlaceholder: "0300-1234567",
    addressLabel: "Pata / Gali",
    creditLimitLabel: "Udhaar Limit (Rs)",
    creditLimitOptionalHint: "Ikhtiyari (0 = koi limit nahi)",
    dueDaysLabel: "Wapsi ke Din",
    notesLabel: "Koi Khas Baat",
    saveBtn: "Gahak Save Karein",
    cancelBtn: "Band Karein",
  },
  customerDetail: {
    backToKhata: "Wapas Khata",
    currentBalance: "Kul Baqi Raqam",
    totalUdhaar: "Kul Udhaar",
    totalPaid: "Kul Wasooli",
    creditLimit: "Udhaar Limit",
    limitWarningTitle: "Udhaar Limit Paar Ho Gayi!",
    limitWarningBody: "Is gahak ka udhaar muqarrar had se zyada ho chuka hai.",
    willCrossLimitTitle: "Khabardaar: Udhaar Limit Paar Ho Jayegi!",
    willCrossLimitBody: "Is entry ke baad kul udhaar",
    editLimitBtn: "Limit Badlein",
    saveLimitBtn: "Save",
    noLimitSet: "Koi limit nahi",
    overdueWarning: "Wapsi ki tareekh guzar chuki hai",
    addUdhaarBtn: "+ Udhaar Likhein",
    addPaymentBtn: "+ Wasooli (Jama)",
    amountLabel: "Raqam (Rs mein)",
    quickAmounts: "Fauri Raqam",
    noteLabel: "Tafseel / Samaan (Ikhtiyari)",
    notePlaceholderUdhaar: "Maslan: Atta 10kg, Cheeni 2kg",
    notePlaceholderPayment: "Maslan: Cash wasooli",
    dueDateLabel: "Wapsi ki Tareekh",
    confirmSaveBtn: "Pakka Save Karein",
    cancelBtn: "Radd Karein",
    ledgerHistoryTitle: "Poora Hisaab (Entries)",
    noEntries: "Abhi koi entry darj nahi hui.",
    udhaarBadge: "Udhaar Diya",
    paymentBadge: "Raqam Mili",
    voidedBadge: "Mansookh (Void)",
    voidBtn: "Ghalti / Undo",
    voidTitle: "Entry Mansookh (Void) Karein",
    voidReasonLabel: "Wajah likhein (lazmi) *",
    voidReasonPlaceholder: "Maslan: Ghalti se double entry ho gayi",
    voidConfirmBtn: "Entry Void Karein",
    voidReasonRequired: "Wajah likhna zaroori hai.",
    whatsappTitle: "WhatsApp Yaad-Dehani",
    whatsappDesc: "Neeche message check ya tabdeel karke ek tap mein WhatsApp bhejein.",
    whatsappOpenBtn: "WhatsApp par Bhejein",
    whatsappNoPhone: "Is gahak ka phone number darj nahi hai.",
    editTemplateHint: "Aap bhejne se pehle message badal sakte hain",
    invalidAmount: "Meherbani karke sahi raqam likhein (1 Rs ya zyada).",
  },
  barcode: {
    scanBtn: "Barcode Scan",
    modalTitle: "Barcode Scan ya Type Karein",
    cameraHint: "Camera ko barcode ke samne rakhein...",
    unsupportedHint: "Is phone/browser mein auto camera scan available nahi — neeche barcode number type karein.",
    manualLabel: "Barcode Number",
    manualPlaceholder: "Maslan: 8961000000011",
    useCodeBtn: "Barcode Istemaal Karein",
    closeBtn: "Band Karein",
  },
  stock: {
    title: "Stock aur Samaan",
    addItemBtn: "+ Naya Samaan",
    editItemTitle: "Samaan Tabdeel Karein",
    lowStockTitle: "Kam Stock Alert",
    lowStockCount: "items kam hain",
    allCategories: "Sab Categories",
    searchPlaceholder: "Samaan ka naam ya barcode likhein...",
    nameLabel: "Samaan ka Naam *",
    nameUrduLabel: "Urdu Naam",
    categoryLabel: "Category",
    barcodeLabel: "Barcode",
    unitLabel: "Unit",
    buyPriceLabel: "Kharid Qeemat (Rs)",
    sellPriceLabel: "Farokht Qeemat (Rs)",
    stockQtyLabel: "Maujood Stock",
    reorderLabel: "Alert Limit (Kam az kam)",
    saveItemBtn: "Samaan Save Karein",
    adjustBtn: "Stock +/-",
    adjustTitle: "Stock Badhayein / Theek Karein",
    addStockOption: "Naya Stock Aaya (+)",
    adjustStockOption: "Stock Set / Kam Karein",
    qtyLabel: "Miqdar (Qty)",
    reasonLabel: "Wajah / Note",
    saveAdjustBtn: "Stock Save Karein",
    buyPriceHidden: "Kharid qeemat chhupi hai",
    lowBadge: "Stock Kam",
    noItems: "Koi samaan nahi mila.",
    recentMovements: "Haaliya Stock Harkat",
  },
  sales: {
    title: "Fauri Sale / POS",
    searchOrScan: "Item dhoondein ya barcode scan karein...",
    cartTitle: "Bill / Cart",
    emptyCart: "Cart khali hai — neeche se item tap karein.",
    qtyLabel: "Qty",
    subtotal: "Kul Raqam",
    discountLabel: "Riayat / Discount (Rs)",
    total: "Aakhri Bill",
    cashMode: "Cash (Naqad)",
    udhaarMode: "Udhaar (Khata)",
    selectCustomer: "Gahak Chunein *",
    chooseCustomerPrompt: "-- Gahak chunein --",
    completeSaleBtn: "Bill Pakka Karein",
    receiptTitle: "Sale Receipt",
    printBtn: "Print Karein",
    whatsappShareBtn: "WhatsApp Bill Bhejein",
    newSaleBtn: "Naya Bill Banayein",
    recentSalesTitle: "Aaj ki Sales",
    inStock: "Stock:",
    outOfStock: "Khatam",
  },
  purchases: {
    title: "Kharidari aur Suppliers",
    newPurchaseBtn: "+ Naya Maal Aaya",
    addSupplierBtn: "+ Naya Supplier",
    supplierBalancesTitle: "Suppliers ka Hisaab",
    selectSupplier: "Supplier / Wholesaler *",
    chooseSupplierPrompt: "-- Supplier chunein --",
    addLineItem: "+ Aur Item Shaamil Karein",
    qtyLabel: "Qty",
    unitBuyPriceLabel: "Fi Unit Kharid (Rs)",
    invoiceLabel: "Parchi / Bill No.",
    paymentCash: "Naqad Adaigi (Cash)",
    paymentUdhaar: "Supplier Udhaar",
    savePurchaseBtn: "Kharidari Save Karein",
    paySupplierBtn: "Supplier ko Adaigi",
    paymentAmountLabel: "Adaigi Raqam (Rs)",
    recentPurchasesTitle: "Haaliya Kharidari",
    supplierNameLabel: "Supplier ka Naam *",
    supplierCompanyLabel: "Dukaan / Company",
    supplierPhoneLabel: "Phone",
    saveSupplierBtn: "Supplier Save Karein",
    payableLabel: "Dena Baqi",
    settledLabel: "Clear",
  },
  reports: {
    title: "Kharch aur Munafa (P&L)",
    daily: "Aaj",
    weekly: "7 Din",
    monthly: "30 Din",
    totalSales: "Kul Sale",
    cogs: "Samaan ki Laagat (COGS)",
    grossProfit: "Khaam Munafa",
    expenses: "Dukaan ke Kharch",
    netProfit: "Saaf Munafa (Net)",
    chartTitle: "Sales, Laagat aur Munafa",
    profitNoteTitle: "Munafa kaise hisaab hota hai?",
    profitNoteBody:
      "Munafa = Kul Sale (discount ke baad) - Samaan ki darj kharid qeemat (COGS) - Dukaan ke kharch. Agar kisi item ki kharid qeemat 0 hai to uski laagat 0 shumar hoti hai.",
    printReportBtn: "Report Print Karein",
    addExpenseTitle: "+ Kharch Likhein",
    categoryLabel: "Kharch ki Qisam",
    catRent: "Kiraya (Rent)",
    catElectricity: "Bijli (Electricity)",
    catSalary: "Tankhwa (Salary)",
    catOther: "Deegar (Other)",
    amountLabel: "Raqam (Rs)",
    noteLabel: "Tafseel",
    dateLabel: "Tareekh",
    saveExpenseBtn: "Kharch Save Karein",
    topItemsTitle: "Sab se Zyada Bikne Wale Items",
    lowMarginTitle: "Kam Munafa (Low Margin) Items",
    recentExpensesTitle: "Haaliya Kharch",
    soldQty: "Bika:",
    marginPct: "Margin:",
    noData: "Is muddat mein koi data nahi.",
  },
  closing: {
    title: "Rozana Din Band (Closing)",
    dateLabel: "Tareekh",
    cashSalesIn: "Naqad Sale Aayi",
    udhaarGiven: "Udhaar Diya Gaya",
    paymentsReceived: "Udhaar Wasooli Mili",
    cashExpensesOut: "Naqad Kharch Hua",
    cashPurchasesOut: "Naqad Maal Khareeda",
    netCashInDrawer: "Galle mein Andazan Cash",
    lowStockAlerts: "Kam Stock Wale Items",
    allStockHealthy: "Saara stock theek miqdar mein hai.",
    shareWhatsappBtn: "WhatsApp par Summary Bhejein",
    printClosingBtn: "Closing Print Karein",
  },
  settings: {
    title: "Team, Roles aur Backup",
    teamTitle: "Dukaan ki Team",
    demoRoleTitle: "Role Test Switcher (Demo)",
    demoRoleDesc: "Owner, Manager aur Helper views check karne ke liye role badlein.",
    activeUserLabel: "Maujooda User:",
    addMemberTitle: "Naya Staff Shaamil Karein",
    memberNameLabel: "Naam *",
    memberPhoneLabel: "Phone",
    memberRoleLabel: "Role",
    addMemberBtn: "Staff Shaamil Karein",
    permissionsTitle: "Roles ke Ikhtiyarat",
    permOwner: "Owner: Poora ikhtiyar — munafa, kharid qeemat, void, team aur CSV backup.",
    permManager: "Manager: Sales, khata, stock, kharidari, munafa aur export — team nahi badal sakta.",
    permHelper: "Helper: Sale aur khata entry kar sakta hai — munafa, kharid qeemat aur export nahi dekh sakta.",
    backupTitle: "CSV Backup / Export",
    backupDesc: "Apne record ki copy phone ya computer mein download karein.",
    exportCustomers: "Customers CSV",
    exportLedger: "Khata Ledger CSV",
    exportItems: "Stock Items CSV",
    exportSales: "Sales CSV",
    voiceThresholdLabel: "Voice Extra Confirmation Limit (Rs)",
    saveThresholdBtn: "Save Limit",
    auditLogTitle: "Audit Log (Kaun Kya Tabdeel Kiya)",
    auditLogEmpty: "Abhi koi audit record maujood nahi.",
  },
  voice: {
    buttonLabel: "Munshi Assistant",
    title: "Munshi Assistant",
    subtitle: "Type in Urdu, Roman Urdu, or English",
    tapToSpeak: "Type below",
    listening: "Sun raha hoon...",
    thinking: "Munshi soch raha hai...",
    inputPlaceholder: "Yahan likhein (maslan: Haji Rehman 500 udhaar)...",
    sendBtn: "Bhejein",
    confirmYes: "ہاں (Haan)",
    confirmNo: "نہیں (Nahi)",
    speakAgain: "دوبارہ بولو (Dobara bolo)",
    extraConfirmTitle: "Bari Raqam ki Tasdeeq",
    extraConfirmPrompt: "Yeh raqam muqarrar had se zyada hai. Kya aap waqai pakka save karna chahte hain?",
    extraConfirmBtn: "Pakka Haan — Save Karein",
    undoBtn: "Undo (Wapas Karein)",
    undoneDone: "Entry mansookh (undo) kar di gayi.",
    beforeLabel: "Pehle",
    afterLabel: "Baad mein",
    udhaarAction: "Udhaar Entry",
    paymentAction: "Wasooli (Jama)",
    stockAction: "Stock Tabdeeli",
    muteVoice: "Awaaz Band",
    unmuteVoice: "Awaaz Chalu",
    micUnsupported: "Is browser mein mic support nahi — neeche type karein.",
  },
  landing: {
    badge: "100% Free • Pakistani Kiryana Shops ke Liye",
    heroTitle: "Kiryana Store Ka Digital Khata & Hisab",
    heroSubtext:
      "Parchi aur register ki jhanjhat khatam karein. Udhaar, cash sale, stock aur rozana munafa apne phone par aasani se rakhein — bina internet ke bhi.",
    ctaPrimary: "Free Try Karein",
    ctaOpenApp: "Apna Khata Kholein",
    ctaLogin: "Login Karein",
    heroImgAlt: "Munshi Kiryana Digital Khata aur Hisab App ka Icon",
    featuresTitle: "Dukaan Ke Liye Har Zaroori Sahulat",
    features: [
      {
        title: "Khata / Udhaar",
        desc: "Gahakon ka udhaar aur wasooli likhein, credit limit warning aur 1-tap WhatsApp reminder bhejein.",
      },
      {
        title: "POS / Fauri Sale",
        desc: "Tez bill banayein, barcode scan karein, cash ya udhaar par sale darj karein aur receipt share karein.",
      },
      {
        title: "Stock & Alerts",
        desc: "Har item ka stock aur kharid/farokht qeemat sambhalein — kam stock par fori alert payein.",
      },
      {
        title: "Munafa aur Kharch (P&L)",
        desc: "Rozana, haftawar aur mahana sale, kharch aur saaf munafa ek nazar mein dekhein.",
      },
      {
        title: "Team Access (Roles)",
        desc: "Owner, Manager aur Helper roles set karein — helper munafa ya kharid qeemat nahi dekh sakta.",
      },
      {
        title: "Bina Internet Bhi Chale",
        desc: "Agar net band ho tab bhi entry phone mein save rehti hai aur internet aane par khud sync ho jati hai.",
      },
    ],
    howTitle: "Kaise Kaam Karta Hai",
    steps: [
      {
        title: "1. Free Try Karein ya Dukaan Banayein",
        desc: "Demo dukaan ek tap mein kholein ya apni kiryana shop ka naam daal kar account shuru karein.",
      },
      {
        title: "2. Udhaar, Sale aur Stock Likhein",
        desc: "Sirf 3 taps mein gahak ka udhaar, wasooli, POS bill aur dukaan ke kharch darj karein.",
      },
      {
        title: "3. WhatsApp Reminder & Din Band",
        desc: "Overdue gahakon ko WhatsApp yaad-dehani bhejein aur raat ko 1 click mein rozana closing dekhein.",
      },
    ],
    faqTitle: "Aam Sawalat (FAQ)",
    faqs: [
      {
        q: "Kya Munshi app bilkul free hai?",
        a: "Ji haan, chhoti kiryana dukaanon ke liye Munshi 100% free hai — bina kisi mahana fees ke.",
      },
      {
        q: "Agar dukaan mein internet band ho jaye to kya hoga?",
        a: "Koi masla nahi. Aapka saara hisaab pehle phone mein mehfooz hota hai aur internet aane par khud sync ho jata hai.",
      },
      {
        q: "Kya mera data mehfooz rahega aur doosri dukaan dekh sakti hai?",
        a: "Har dukaan ka data alag aur mehfooz rehta hai. Koi doosri dukaan aapke gahak ya hisaab nahi dekh sakti.",
      },
      {
        q: "Kya main apne staff (helper) ko alag access de sakta hoon?",
        a: "Ji haan. Helper sirf sale aur khata entry kar sakta hai — woh aapka munafa, kharid qeemat ya CSV backup nahi dekh sakta.",
      },
      {
        q: "Kya ghalti se likhi hui entry theek ho sakti hai?",
        a: "Ji haan, kisi bhi ghalat entry ko wajah likh kar Undo (Void) kiya ja sakta hai aur uska mukammal audit record mehfooz rehta hai.",
      },
    ],
    contactTitle: "Madad ya Mashwara Chahiye?",
    contactDesc: "Kisi bhi sawal ya feedback ke liye WhatsApp par rabta karein.",
    contactWhatsappBtn: "WhatsApp par Rabta Karein",
  },
};

const urdu: Dictionary = {
  appName: "منشی",
  tagline: "دکان کا آسان ادھار اور حساب کتاب",
  disclaimer:
    "منشی صرف حساب رکھنے کے لیے ہے؛ یہ اکاؤنٹنگ، ٹیکس یا قانونی مشورے کا ٹول نہیں ہے۔",
  privacyNote:
    "آپ کا ڈیٹا آپ کی دکان کے اکاؤنٹ میں محفوظ رہتا ہے اور انٹرنیٹ کے بغیر فون میں بھی محفوظ ہوتا ہے۔",
  nav: {
    khata: "کھاتہ",
    sales: "سیل / بل",
    stock: "اسٹاک",
    purchases: "خریداری",
    reports: "منافع / خرچ",
    closing: "دن بند",
    settings: "ٹیم / بیک اپ",
    addCustomer: "نیا گاہک",
    signOut: "باہر نکلیں",
    syncNow: "سنک کریں",
    more: "مزید",
  },
  roles: {
    owner: "مالک (Owner)",
    manager: "منیجر (Manager)",
    helper: "مددگار (Helper)",
    helperRestricted: "ہیلپر رول میں منافع، خرید قیمت اور ایکسپورٹ پوشیدہ ہے۔",
    recordedBy: "درج کیا:",
  },
  status: {
    online: "آن لائن",
    offline: "آف لائن (فون میں محفوظ ہو رہا ہے)",
    demoMode: "ڈیمو موڈ (فرضی ڈیٹا)",
    pendingChanges: "انٹرنیٹ آنے پر محفوظ ہو جائے گا",
    allSynced: "سب محفوظ اور سنک ہے",
    syncing: "سنک ہو رہا ہے...",
  },
  auth: {
    title: "منشی میں خوش آمدید",
    subtitle: "اپنی کریانہ دکان کا ڈیجیٹل کھاتہ شروع کریں",
    emailLabel: "ای میل ایڈریس",
    passwordLabel: "پاس ورڈ",
    signInBtn: "لاگ ان کریں",
    signUpBtn: "نیا اکاؤنٹ بنائیں",
    switchToSignUp: "نیا اکاؤنٹ بنانا ہے؟ یہاں دبائیں",
    switchToSignIn: "پہلے سے اکاؤنٹ ہے؟ لاگ ان کریں",
    demoBtn: "ڈیمو دکان چلائیں (بغیر لاگ ان)",
    demoHint: "ٹیسٹ کے لیے فرضی دکان، اسٹاک، سیلز اور گاہک شامل ہو جائیں گے۔",
    supabaseMissing:
      "Supabase کی سیٹنگ موجود نہیں — آپ ابھی بھی ڈیمو موڈ میں پوری ایپ آف لائن چلا سکتے ہیں۔",
    checkEmail: "اکاؤنٹ بن گیا! اگر تصدیقی ای میل آئی ہو تو چیک کریں یا لاگ ان کریں۔",
  },
  onboarding: {
    title: "اپنی دکان سیٹ اپ کریں",
    subtitle: "صرف 1 منٹ میں آپ کا ڈیجیٹل کھاتہ تیار",
    shopNameLabel: "دکان کا نام",
    shopNamePlaceholder: "مثلاً: بسم اللہ کریانہ اسٹور",
    ownerNameLabel: "مالک کا نام",
    ownerNamePlaceholder: "مثلاً: حاجی رشید",
    phoneLabel: "موبائل / واٹس ایپ نمبر",
    cityLabel: "شہر / علاقہ",
    cityPlaceholder: "مثلاً: لاہور",
    defaultLimitLabel: "عام ادھار حد (روپے)",
    languageLabel: "زبان منتخب کریں",
    submitBtn: "کھاتہ شروع کریں",
    saving: "دکان محفوظ ہو رہی ہے...",
  },
  dashboard: {
    totalReceivable: "کل لینا ہے (مجموعی ادھار)",
    activeDebtors: "ادھار والے گاہک",
    overdueCount: "تاخیر شدہ",
    searchPlaceholder: "گاہک کا نام یا فون لکھیں...",
    filterAll: "سب گاہک",
    filterDebtors: "ادھار باقی",
    filterOverdue: "وقت گزر گیا",
    topDebtorsTitle: "زیادہ ادھار والے گاہک",
    overdueTitle: "جلد وصولی کریں",
    allCustomersTitle: "تمام گاہک",
    noCustomers: "ابھی کوئی گاہک موجود نہیں۔",
    addFirstCustomer: "پہلا گاہک شامل کریں",
    settled: "حساب برابر",
    advance: "ایڈوانس جمع",
    overdueBadge: "تاخیر",
    overLimitBadge: "حد سے زیادہ",
    daysOverdue: "دن تاخیر",
    tapToOpen: "کھاتہ کھولیں",
    todaySale: "آج کی سیل",
    todayProfit: "آج کا منافع",
    cashInHand: "گلے میں کیش",
    whatsappReminderBtn: "واٹس ایپ یاد دہانی",
    paymentReceivedBtn: "رقم مل گئی",
    paymentModalTitle: "وصولی درج کریں",
    paymentFullBtn: "پورا",
    sortLabel: "ترتیب",
    sortHighestUdhaar: "زیادہ ادھار",
    sortOldestDue: "پرانا بقایا",
    sortNameAz: "نام A-Z",
  },
  customerModal: {
    title: "نیا گاہک شامل کریں",
    nameLabel: "گاہک کا نام *",
    namePlaceholder: "مثلاً: بلال چائے ہوٹل",
    phoneLabel: "فون / واٹس ایپ نمبر",
    phonePlaceholder: "0300-1234567",
    addressLabel: "پتہ / گلی",
    creditLimitLabel: "ادھار کی حد (روپے)",
    creditLimitOptionalHint: "اختیاری (0 = کوئی حد نہیں)",
    dueDaysLabel: "واپسی کے دن",
    notesLabel: "خاص نوٹ",
    saveBtn: "گاہک محفوظ کریں",
    cancelBtn: "بند کریں",
  },
  customerDetail: {
    backToKhata: "واپس کھاتہ",
    currentBalance: "کل باقی رقم",
    totalUdhaar: "کل ادھار",
    totalPaid: "کل وصولی",
    creditLimit: "ادھار حد",
    limitWarningTitle: "ادھار کی حد پار ہو گئی!",
    limitWarningBody: "اس گاہک کا ادھار مقررہ حد سے زیادہ ہو چکا ہے۔",
    willCrossLimitTitle: "خبردار: ادھار کی حد پار ہو جائے گی!",
    willCrossLimitBody: "اس اندراج کے بعد کل ادھار",
    editLimitBtn: "حد بدلیں",
    saveLimitBtn: "محفوظ",
    noLimitSet: "کوئی حد نہیں",
    overdueWarning: "واپسی کی تاریخ گزر چکی ہے",
    addUdhaarBtn: "+ ادھار لکھیں",
    addPaymentBtn: "+ وصولی (جمع)",
    amountLabel: "رقم (روپے میں)",
    quickAmounts: "فوری رقم",
    noteLabel: "تفصیل / سامان (اختیاری)",
    notePlaceholderUdhaar: "مثلاً: آٹا 10 کلو، چینی 2 کلو",
    notePlaceholderPayment: "مثلاً: نقد وصولی",
    dueDateLabel: "واپسی کی تاریخ",
    confirmSaveBtn: "محفوظ کریں",
    cancelBtn: "منسوخ کریں",
    ledgerHistoryTitle: "پورا حساب (اندراجات)",
    noEntries: "ابھی کوئی اندراج موجود نہیں۔",
    udhaarBadge: "ادھار دیا",
    paymentBadge: "رقم ملی",
    voidedBadge: "منسوخ (Void)",
    voidBtn: "غلطی / منسوخ",
    voidTitle: "اندراج منسوخ (Void) کریں",
    voidReasonLabel: "وجہ لکھیں (لازمی) *",
    voidReasonPlaceholder: "مثلاً: غلطی سے دو بار اندراج ہو گیا",
    voidConfirmBtn: "اندراج منسوخ کریں",
    voidReasonRequired: "وجہ لکھنا ضروری ہے۔",
    whatsappTitle: "واٹس ایپ یاد دہانی",
    whatsappDesc: "نیچے پیغام چیک یا تبدیل کر کے ایک کلک میں واٹس ایپ بھیجیں۔",
    whatsappOpenBtn: "واٹس ایپ پر بھیجیں",
    whatsappNoPhone: "اس گاہک کا فون نمبر درج نہیں ہے۔",
    editTemplateHint: "آپ بھیجنے سے پہلے پیغام تبدیل کر سکتے ہیں",
    invalidAmount: "براہ کرم درست رقم درج کریں (1 روپے یا زیادہ)۔",
  },
  barcode: {
    scanBtn: "بارکوڈ اسکین",
    modalTitle: "بارکوڈ اسکین یا ٹائپ کریں",
    cameraHint: "کیمرہ بارکوڈ کے سامنے رکھیں...",
    unsupportedHint: "اس براؤزر میں آٹو اسکین دستیاب نہیں — نیچے بارکوڈ نمبر لکھیں۔",
    manualLabel: "بارکوڈ نمبر",
    manualPlaceholder: "مثلاً: 8961000000011",
    useCodeBtn: "بارکوڈ استعمال کریں",
    closeBtn: "بند کریں",
  },
  stock: {
    title: "اسٹاک اور سامان",
    addItemBtn: "+ نیا سامان",
    editItemTitle: "سامان تبدیل کریں",
    lowStockTitle: "کم اسٹاک الرٹ",
    lowStockCount: "اشیاء کم ہیں",
    allCategories: "تمام اقسام",
    searchPlaceholder: "سامان کا نام یا بارکوڈ لکھیں...",
    nameLabel: "سامان کا نام *",
    nameUrduLabel: "اردو نام",
    categoryLabel: "کیٹیگری",
    barcodeLabel: "بارکوڈ",
    unitLabel: "یونٹ",
    buyPriceLabel: "خرید قیمت (روپے)",
    sellPriceLabel: "فروخت قیمت (روپے)",
    stockQtyLabel: "موجودہ اسٹاک",
    reorderLabel: "کم از کم حد",
    saveItemBtn: "سامان محفوظ کریں",
    adjustBtn: "اسٹاک +/-",
    adjustTitle: "اسٹاک بڑھائیں / درست کریں",
    addStockOption: "نیا اسٹاک آیا (+)",
    adjustStockOption: "اسٹاک سیٹ کریں",
    qtyLabel: "مقدار",
    reasonLabel: "وجہ / نوٹ",
    saveAdjustBtn: "اسٹاک محفوظ کریں",
    buyPriceHidden: "خرید قیمت پوشیدہ ہے",
    lowBadge: "کم اسٹاک",
    noItems: "کوئی سامان نہیں ملا۔",
    recentMovements: "حالیہ اسٹاک حرکت",
  },
  sales: {
    title: "فوری سیل / بل",
    searchOrScan: "آئٹم تلاش کریں یا بارکوڈ اسکین کریں...",
    cartTitle: "بل / کارٹ",
    emptyCart: "کارٹ خالی ہے — نیچے سے آئٹم منتخب کریں۔",
    qtyLabel: "مقدار",
    subtotal: "کل رقم",
    discountLabel: "رعایت / ڈسکاؤنٹ (روپے)",
    total: "آخری بل",
    cashMode: "نقد (Cash)",
    udhaarMode: "ادھار (کھاتہ)",
    selectCustomer: "گاہک منتخب کریں *",
    chooseCustomerPrompt: "-- گاہک منتخب کریں --",
    completeSaleBtn: "بل پکا کریں",
    receiptTitle: "سیل رسید",
    printBtn: "پرنٹ کریں",
    whatsappShareBtn: "واٹس ایپ پر بل بھیجیں",
    newSaleBtn: "نیا بل بنائیں",
    recentSalesTitle: "حالیہ سیلز",
    inStock: "اسٹاک:",
    outOfStock: "ختم",
  },
  purchases: {
    title: "خریداری اور سپلائرز",
    newPurchaseBtn: "+ نیا مال آیا",
    addSupplierBtn: "+ نیا سپلائر",
    supplierBalancesTitle: "سپلائرز کا حساب",
    selectSupplier: "سپلائر / ہول سیلر *",
    chooseSupplierPrompt: "-- سپلائر منتخب کریں --",
    addLineItem: "+ مزید آئٹم شامل کریں",
    qtyLabel: "مقدار",
    unitBuyPriceLabel: "فی یونٹ خرید (روپے)",
    invoiceLabel: "بل / پرچی نمبر",
    paymentCash: "نقد ادائیگی",
    paymentUdhaar: "سپلائر ادھار",
    savePurchaseBtn: "خریداری محفوظ کریں",
    paySupplierBtn: "سپلائر کو ادائیگی",
    paymentAmountLabel: "ادائیگی کی رقم (روپے)",
    recentPurchasesTitle: "حالیہ خریداری",
    supplierNameLabel: "سپلائر کا نام *",
    supplierCompanyLabel: "دکان / کمپنی",
    supplierPhoneLabel: "فون نمبر",
    saveSupplierBtn: "سپلائر محفوظ کریں",
    payableLabel: "دینا باقی",
    settledLabel: "حساب برابر",
  },
  reports: {
    title: "اخراجات اور منافع (P&L)",
    daily: "آج",
    weekly: "7 دن",
    monthly: "30 دن",
    totalSales: "کل سیل",
    cogs: "مال کی لاگت (COGS)",
    grossProfit: "خام منافع",
    expenses: "دکان کے اخراجات",
    netProfit: "خالص منافع",
    chartTitle: "سیل، لاگت اور منافع",
    profitNoteTitle: "منافع کیسے حساب ہوتا ہے؟",
    profitNoteBody:
      "منافع = کل سیل (رعایت کے بعد) - مال کی درج شدہ خرید قیمت (COGS) - اخراجات۔",
    printReportBtn: "رپورٹ پرنٹ کریں",
    addExpenseTitle: "+ خرچ لکھیں",
    categoryLabel: "خرچ کی قسم",
    catRent: "کرایہ",
    catElectricity: "بجلی بل",
    catSalary: "تنخواہ",
    catOther: "دیگر",
    amountLabel: "رقم (روپے)",
    noteLabel: "تفصیل",
    dateLabel: "تاریخ",
    saveExpenseBtn: "خرچ محفوظ کریں",
    topItemsTitle: "سب سے زیادہ بکنے والی اشیاء",
    lowMarginTitle: "کم منافع والی اشیاء",
    recentExpensesTitle: "حالیہ اخراجات",
    soldQty: "فروخت:",
    marginPct: "منافع:",
    noData: "اس مدت میں کوئی ڈیٹا نہیں۔",
  },
  closing: {
    title: "روزانہ دن بند (کلوزنگ)",
    dateLabel: "تاریخ",
    cashSalesIn: "نقد سیل آئی",
    udhaarGiven: "ادھار دیا گیا",
    paymentsReceived: "ادھار وصولی ملی",
    cashExpensesOut: "نقد اخراجات",
    cashPurchasesOut: "نقد مال خریدا",
    netCashInDrawer: "گلے میں اندازاً کیش",
    lowStockAlerts: "کم اسٹاک والی اشیاء",
    allStockHealthy: "تمام اسٹاک مناسب مقدار میں ہے۔",
    shareWhatsappBtn: "واٹس ایپ پر خلاصہ بھیجیں",
    printClosingBtn: "کلوزنگ پرنٹ کریں",
  },
  settings: {
    title: "ٹیم، رولز اور بیک اپ",
    teamTitle: "دکان کی ٹیم",
    demoRoleTitle: "رول ٹیسٹ سوئچر (ڈیمو)",
    demoRoleDesc: "مالک، منیجر اور ہیلپر ویوز چیک کرنے کے لیے رول بدلیں۔",
    activeUserLabel: "موجودہ صارف:",
    addMemberTitle: "نیا اسٹاف شامل کریں",
    memberNameLabel: "نام *",
    memberPhoneLabel: "فون",
    memberRoleLabel: "رول",
    addMemberBtn: "اسٹاف شامل کریں",
    permissionsTitle: "رولز کے اختیارات",
    permOwner: "Owner: مکمل اختیار — منافع، خرید قیمت، منسوخی، ٹیم اور بیک اپ۔",
    permManager: "Manager: سیل، کھاتہ، اسٹاک، خریداری، منافع اور ایکسپورٹ۔",
    permHelper: "Helper: صرف سیل اور کھاتہ اندراج — منافع، خرید قیمت اور ایکسپورٹ پوشیدہ۔",
    backupTitle: "CSV بیک اپ / ایکسپورٹ",
    backupDesc: "اپنے ریکارڈ کی کاپی فون یا کمپیوٹر میں ڈاؤن لوڈ کریں۔",
    exportCustomers: "گاہک CSV",
    exportLedger: "کھاتہ لیجر CSV",
    exportItems: "اسٹاک اشیاء CSV",
    exportSales: "سیلز CSV",
    voiceThresholdLabel: "وائس اضافی تصدیق کی حد (روپے)",
    saveThresholdBtn: "حد محفوظ کریں",
    auditLogTitle: "آڈٹ لاگ (تبدیلیوں کا ریکارڈ)",
    auditLogEmpty: "ابھی کوئی آڈٹ ریکارڈ موجود نہیں۔",
  },
  voice: {
    buttonLabel: "منشی اسسٹنٹ",
    title: "منشی اسسٹنٹ",
    subtitle: "اردو، رومن اردو یا انگریزی میں لکھیں",
    tapToSpeak: "نیچے لکھیں",
    listening: "سن رہا ہوں...",
    thinking: "منشی سوچ رہا ہے...",
    inputPlaceholder: "یہاں لکھیں (مثلاً: حاجی رحمٰن 500 ادھار)...",
    sendBtn: "بھیجیں",
    confirmYes: "ہاں (Haan)",
    confirmNo: "نہیں (Nahi)",
    speakAgain: "دوبارہ بولو (Dobara bolo)",
    extraConfirmTitle: "بڑی رقم کی تصدیق",
    extraConfirmPrompt: "یہ رقم مقررہ حد سے زیادہ ہے۔ کیا آپ واقعی محفوظ کرنا چاہتے ہیں؟",
    extraConfirmBtn: "پکا ہاں — محفوظ کریں",
    undoBtn: "واپس کریں (Undo)",
    undoneDone: "اندراج منسوخ (Undo) کر دیا گیا۔",
    beforeLabel: "پہلے",
    afterLabel: "بعد میں",
    udhaarAction: "ادھار اندراج",
    paymentAction: "وصولی (جمع)",
    stockAction: "اسٹاک تبدیلی",
    muteVoice: "آواز بند",
    unmuteVoice: "آواز چالو",
    micUnsupported: "اس براؤزر میں مائیک دستیاب نہیں — نیچے ٹائپ کریں۔",
  },
  landing: {
    badge: "100% مفت • پاکستانی کریانہ دکانوں کے لیے",
    heroTitle: "Kiryana Store Ka Digital Khata & Hisab",
    heroSubtext:
      "رجسٹر اور پرچی کی جھنجھٹ ختم کریں۔ ادھار، نقد سیل، اسٹاک اور روزانہ منافع اپنے فون پر آسانی سے رکھیں — انٹرنیٹ کے بغیر بھی۔",
    ctaPrimary: "Free Try Karein",
    ctaOpenApp: "اپنا کھاتہ کھولیں",
    ctaLogin: "لاگ ان کریں",
    heroImgAlt: "منشی کریانہ ڈیجیٹل کھاتہ ایپ کا آئیکن",
    featuresTitle: "دکان کے لیے ہر ضروری سہولت",
    features: [
      {
        title: "کھاتہ / ادھار",
        desc: "گاہکوں کا ادھار اور وصولی لکھیں، ادھار حد کی وارننگ اور 1 کلک میں واٹس ایپ یاد دہانی بھیجیں۔",
      },
      {
        title: "فوری سیل / POS",
        desc: "تیز بل بنائیں، بارکوڈ اسکین کریں، نقد یا ادھار پر سیل درج کریں اور رسید شیئر کریں۔",
      },
      {
        title: "اسٹاک اور الرٹس",
        desc: "ہر آئٹم کا اسٹاک اور خرید و فروخت کی قیمت سنبھالیں — کم اسٹاک پر فوری الرٹ پائیں۔",
      },
      {
        title: "منافع اور اخراجات (P&L)",
        desc: "روزانہ، ہفتہ وار اور ماہانہ سیل، خرچ اور خالص منافع ایک نظر میں دیکھیں۔",
      },
      {
        title: "ٹیم ایکسیس (رولز)",
        desc: "Owner، Manager اور Helper رولز سیٹ کریں — ہیلپر منافع یا خرید قیمت نہیں دیکھ سکتا۔",
      },
      {
        title: "بغیر انٹرنیٹ بھی چلے",
        desc: "اگر نیٹ بند ہو تب بھی اندراج فون میں محفوظ رہتا ہے اور انٹرنیٹ آنے پر خود سنک ہو جاتا ہے۔",
      },
    ],
    howTitle: "Kaise Kaam Karta Hai",
    steps: [
      {
        title: "1. مفت آزمائیں یا دکان بنائیں",
        desc: "ایک کلک میں ڈیمو دکان کھولیں یا اپنی کریانہ دکان کا نام ڈال کر کھاتہ شروع کریں۔",
      },
      {
        title: "2. ادھار، سیل اور اسٹاک لکھیں",
        desc: "صرف چند سیکنڈ میں گاہک کا ادھار، وصولی، بل اور دکان کے اخراجات درج کریں۔",
      },
      {
        title: "3. واٹس ایپ یاد دہانی اور کلوزنگ",
        desc: "تاخیر والے گاہکوں کو واٹس ایپ پیغام بھیجیں اور رات کو روزانہ کلوزنگ دیکھیں۔",
      },
    ],
    faqTitle: "عام سوالات (FAQ)",
    faqs: [
      {
        q: "کیا منشی ایپ بالکل مفت ہے؟",
        a: "جی ہاں، چھوٹی کریانہ دکانوں کے لیے منشی 100% مفت ہے — بغیر کسی ماہانہ فیس کے۔",
      },
      {
        q: "انٹرنیٹ بند ہونے پر کیا ہوگا؟",
        a: "کوئی مسئلہ نہیں۔ تمام اندراجات پہلے فون میں محفوظ ہوتے ہیں اور انٹرنیٹ آنے پر خود سنک ہو جاتے ہیں۔",
      },
      {
        q: "کیا میرا ڈیٹا محفوظ رہے گا؟",
        a: "ہر دکان کا کھاتہ الگ اور محفوظ رہتا ہے۔ کوئی دوسری دکان آپ کا حساب نہیں دیکھ سکتی۔",
      },
      {
        q: "کیا اسٹاف (ہیلپر) کے لیے الگ اختیار ملتا ہے؟",
        a: "جی ہاں۔ ہیلپر صرف سیل اور کھاتہ لکھ سکتا ہے — منافع، خرید قیمت یا بیک اپ نہیں دیکھ سکتا۔",
      },
      {
        q: "غلطی سے لکھا اندراج کیسے ٹھیک ہوگا؟",
        a: "کسی بھی غلط اندراج کو وجہ لکھ کر منسوخ (Undo) کیا جا سکتا ہے اور آڈٹ لاگ محفوظ رہتا ہے۔",
      },
    ],
    contactTitle: "مدد یا مشورہ چاہیے؟",
    contactDesc: "کسی بھی سوال یا تجویز کے لیے واٹس ایپ پر رابطہ کریں۔",
    contactWhatsappBtn: "واٹس ایپ پر رابطہ کریں",
  },
};

const english: Dictionary = {
  appName: "Munshi",
  tagline: "Simple udhaar & hisaab for your kiryana shop",
  disclaimer:
    "Munshi sirf hisaab rakhne ke liye hai; yeh accounting, tax ya legal tool nahi hai.",
  privacyNote:
    "Your shop data stays scoped to your shop account and is saved offline on this phone when internet drops.",
  nav: {
    khata: "Khata",
    sales: "POS / Sale",
    stock: "Stock",
    purchases: "Purchases",
    reports: "P&L / Exp",
    closing: "Closing",
    settings: "Team / Backup",
    addCustomer: "Add Customer",
    signOut: "Sign Out",
    syncNow: "Sync Now",
    more: "More",
  },
  roles: {
    owner: "Owner",
    manager: "Manager",
    helper: "Helper",
    helperRestricted:
      "Profit, buy prices, and data exports are hidden in Helper view.",
    recordedBy: "By:",
  },
  status: {
    online: "Online",
    offline: "Offline (Saved on device)",
    demoMode: "Demo Mode (Synthetic Data)",
    pendingChanges: "Will save when internet is back",
    allSynced: "All synced",
    syncing: "Syncing...",
  },
  auth: {
    title: "Welcome to Munshi",
    subtitle: "Start your kiryana shop's digital udhaar ledger",
    emailLabel: "Email Address",
    passwordLabel: "Password",
    signInBtn: "Sign In",
    signUpBtn: "Create Account",
    switchToSignUp: "Need a new account? Tap here",
    switchToSignIn: "Already have an account? Sign in",
    demoBtn: "Try Demo Shop (No Login)",
    demoHint: "Loads synthetic demo shop, customers, stock, sales, and expenses.",
    supabaseMissing:
      "Supabase env vars are not set — you can still test the full offline app in Demo Mode.",
    checkEmail: "Account created! Confirm your email if prompted, then sign in.",
  },
  onboarding: {
    title: "Set Up Your Shop",
    subtitle: "Your digital khata ready in 1 minute",
    shopNameLabel: "Shop Name",
    shopNamePlaceholder: "e.g. Bismillah Kiryana Store",
    ownerNameLabel: "Owner Name",
    ownerNamePlaceholder: "e.g. Haji Rashid",
    phoneLabel: "Mobile / WhatsApp Number",
    cityLabel: "City / Area",
    cityPlaceholder: "e.g. Lahore",
    defaultLimitLabel: "Default Credit Limit (Rs)",
    languageLabel: "Choose Language",
    submitBtn: "Start Khata",
    saving: "Saving shop...",
  },
  dashboard: {
    totalReceivable: "Total Receivable",
    activeDebtors: "Customers Owing",
    overdueCount: "Overdue",
    searchPlaceholder: "Search customer name or phone...",
    filterAll: "All",
    filterDebtors: "Owing",
    filterOverdue: "Overdue",
    topDebtorsTitle: "Top Debtors",
    overdueTitle: "Overdue Reminders",
    allCustomersTitle: "All Customers",
    noCustomers: "No customers match your filter.",
    addFirstCustomer: "Add First Customer",
    settled: "Settled",
    advance: "Advance",
    overdueBadge: "Overdue",
    overLimitBadge: "Over Limit",
    daysOverdue: "days late",
    tapToOpen: "Open khata",
    todaySale: "Today's Sale",
    todayProfit: "Today's Profit",
    cashInHand: "Cash in Hand",
    whatsappReminderBtn: "WhatsApp Reminder",
    paymentReceivedBtn: "Payment Received",
    paymentModalTitle: "Record Payment Received",
    paymentFullBtn: "Full",
    sortLabel: "Sort",
    sortHighestUdhaar: "Highest udhaar",
    sortOldestDue: "Oldest due",
    sortNameAz: "Name A-Z",
  },
  customerModal: {
    title: "Add New Customer",
    nameLabel: "Customer Name *",
    namePlaceholder: "e.g. Bilal Chai Hotel",
    phoneLabel: "Phone / WhatsApp",
    phonePlaceholder: "0300-1234567",
    addressLabel: "Address / Street",
    creditLimitLabel: "Credit Limit (Rs)",
    creditLimitOptionalHint: "Optional (0 = no limit)",
    dueDaysLabel: "Default Due Days",
    notesLabel: "Notes",
    saveBtn: "Save Customer",
    cancelBtn: "Cancel",
  },
  customerDetail: {
    backToKhata: "Back to Khata",
    currentBalance: "Current Balance",
    totalUdhaar: "Total Udhaar",
    totalPaid: "Total Paid",
    creditLimit: "Credit Limit",
    limitWarningTitle: "Credit Limit Exceeded!",
    limitWarningBody: "This customer's udhaar is above their set credit limit.",
    willCrossLimitTitle: "Warning: New Udhaar Will Exceed Credit Limit!",
    willCrossLimitBody: "Projected balance after this entry",
    editLimitBtn: "Edit Limit",
    saveLimitBtn: "Save",
    noLimitSet: "No limit",
    overdueWarning: "Payment due date has passed",
    addUdhaarBtn: "+ Add Udhaar",
    addPaymentBtn: "+ Record Payment",
    amountLabel: "Amount (Rs)",
    quickAmounts: "Quick Amounts",
    noteLabel: "Item / Note (Optional)",
    notePlaceholderUdhaar: "e.g. Atta 10kg, Sugar 2kg",
    notePlaceholderPayment: "e.g. Cash received",
    dueDateLabel: "Due Date",
    confirmSaveBtn: "Confirm & Save",
    cancelBtn: "Cancel",
    ledgerHistoryTitle: "Ledger History",
    noEntries: "No ledger entries yet.",
    udhaarBadge: "Udhaar",
    paymentBadge: "Payment",
    voidedBadge: "Voided",
    voidBtn: "Void / Undo",
    voidTitle: "Void Ledger Entry",
    voidReasonLabel: "Reason for voiding (required) *",
    voidReasonPlaceholder: "e.g. Entered twice by mistake",
    voidConfirmBtn: "Confirm Void",
    voidReasonRequired: "A reason is required to void an entry.",
    whatsappTitle: "WhatsApp Reminder",
    whatsappDesc: "Review or edit this polite reminder and send via WhatsApp in one tap.",
    whatsappOpenBtn: "Send on WhatsApp",
    whatsappNoPhone: "No phone number saved for this customer.",
    editTemplateHint: "You can edit the message before sending",
    invalidAmount: "Please enter a valid amount (Rs 1 or more).",
  },
  barcode: {
    scanBtn: "Scan Barcode",
    modalTitle: "Scan or Enter Barcode",
    cameraHint: "Point camera at product barcode...",
    unsupportedHint: "Browser camera BarcodeDetector unavailable here — enter barcode manually below.",
    manualLabel: "Barcode Number",
    manualPlaceholder: "e.g. 8961000000011",
    useCodeBtn: "Use Barcode",
    closeBtn: "Close",
  },
  stock: {
    title: "Stock & Items",
    addItemBtn: "+ Add Item",
    editItemTitle: "Edit Item",
    lowStockTitle: "Low Stock Alerts",
    lowStockCount: "items low",
    allCategories: "All Categories",
    searchPlaceholder: "Search item name or barcode...",
    nameLabel: "Item Name *",
    nameUrduLabel: "Urdu Name",
    categoryLabel: "Category",
    barcodeLabel: "Barcode",
    unitLabel: "Unit",
    buyPriceLabel: "Buy Price (Rs)",
    sellPriceLabel: "Sell Price (Rs)",
    stockQtyLabel: "Current Stock",
    reorderLabel: "Reorder Alert Level",
    saveItemBtn: "Save Item",
    adjustBtn: "Stock +/-",
    adjustTitle: "Add / Adjust Stock",
    addStockOption: "Stock In (+)",
    adjustStockOption: "Set Exact Stock",
    qtyLabel: "Quantity",
    reasonLabel: "Note / Reason",
    saveAdjustBtn: "Save Stock",
    buyPriceHidden: "Buy price hidden",
    lowBadge: "Low Stock",
    noItems: "No items found.",
    recentMovements: "Recent Stock Movements",
  },
  sales: {
    title: "POS / Quick Sale",
    searchOrScan: "Search item or scan barcode...",
    cartTitle: "Current Bill",
    emptyCart: "Cart is empty — tap items below to add.",
    qtyLabel: "Qty",
    subtotal: "Subtotal",
    discountLabel: "Discount (Rs)",
    total: "Final Total",
    cashMode: "Cash",
    udhaarMode: "Udhaar (Khata)",
    selectCustomer: "Select Customer *",
    chooseCustomerPrompt: "-- Choose customer --",
    completeSaleBtn: "Complete Sale",
    receiptTitle: "Sale Receipt",
    printBtn: "Print Receipt",
    whatsappShareBtn: "Share on WhatsApp",
    newSaleBtn: "New Sale",
    recentSalesTitle: "Recent Sales",
    inStock: "Stock:",
    outOfStock: "Out of stock",
  },
  purchases: {
    title: "Purchases & Suppliers",
    newPurchaseBtn: "+ Record Purchase",
    addSupplierBtn: "+ Add Supplier",
    supplierBalancesTitle: "Supplier Balances",
    selectSupplier: "Supplier / Wholesaler *",
    chooseSupplierPrompt: "-- Select supplier --",
    addLineItem: "+ Add Another Item",
    qtyLabel: "Qty",
    unitBuyPriceLabel: "Unit Buy Price (Rs)",
    invoiceLabel: "Invoice / Parchi No.",
    paymentCash: "Cash Paid",
    paymentUdhaar: "Supplier Udhaar",
    savePurchaseBtn: "Save Purchase",
    paySupplierBtn: "Pay Supplier",
    paymentAmountLabel: "Payment Amount (Rs)",
    recentPurchasesTitle: "Recent Purchases",
    supplierNameLabel: "Supplier Name *",
    supplierCompanyLabel: "Shop / Company",
    supplierPhoneLabel: "Phone",
    saveSupplierBtn: "Save Supplier",
    payableLabel: "Payable",
    settledLabel: "Settled",
  },
  reports: {
    title: "Expenses & P&L Reports",
    daily: "Daily",
    weekly: "Weekly",
    monthly: "Monthly",
    totalSales: "Total Sales",
    cogs: "Cost of Goods (COGS)",
    grossProfit: "Gross Profit",
    expenses: "Expenses",
    netProfit: "Net Profit",
    chartTitle: "Sales, Cost & Net Profit",
    profitNoteTitle: "How is profit calculated?",
    profitNoteBody:
      "Net Profit = Net Sales (after discount) - Recorded Buy Cost of Sold Items (COGS) - Shop Expenses. Items with Rs 0 buy price contribute Rs 0 COGS.",
    printReportBtn: "Print Report",
    addExpenseTitle: "+ Record Expense",
    categoryLabel: "Expense Category",
    catRent: "Rent",
    catElectricity: "Electricity",
    catSalary: "Salary",
    catOther: "Other",
    amountLabel: "Amount (Rs)",
    noteLabel: "Note",
    dateLabel: "Date",
    saveExpenseBtn: "Save Expense",
    topItemsTitle: "Top Selling Items",
    lowMarginTitle: "Low Margin Items",
    recentExpensesTitle: "Recent Expenses",
    soldQty: "Sold:",
    marginPct: "Margin:",
    noData: "No records in this period.",
  },
  closing: {
    title: "Daily Closing Summary",
    dateLabel: "Closing Date",
    cashSalesIn: "Cash Sales In",
    udhaarGiven: "Udhaar Given",
    paymentsReceived: "Udhaar Payments Received",
    cashExpensesOut: "Expenses Paid",
    cashPurchasesOut: "Cash Purchases",
    netCashInDrawer: "Estimated Cash in Drawer",
    lowStockAlerts: "Low Stock Alerts",
    allStockHealthy: "All items are above reorder level.",
    shareWhatsappBtn: "Share Summary on WhatsApp",
    printClosingBtn: "Print Closing",
  },
  settings: {
    title: "Team Roles & Backup",
    teamTitle: "Shop Team",
    demoRoleTitle: "Demo Role Switcher",
    demoRoleDesc: "Switch between Owner, Manager, and Helper to test role restrictions.",
    activeUserLabel: "Active User:",
    addMemberTitle: "Add Team Member",
    memberNameLabel: "Name *",
    memberPhoneLabel: "Phone",
    memberRoleLabel: "Role",
    addMemberBtn: "Add Member",
    permissionsTitle: "Role Permissions",
    permOwner: "Owner: Full access — profit, buy prices, voiding, team management & CSV exports.",
    permManager: "Manager: Sales, khata, stock, purchases, profit reports & CSV exports.",
    permHelper: "Helper: Can record sales & khata entries — cannot see profit, buy prices, or export data.",
    backupTitle: "CSV Backup / Export",
    backupDesc: "Download CSV backups of your shop records.",
    exportCustomers: "Customers CSV",
    exportLedger: "Ledger Entries CSV",
    exportItems: "Stock Items CSV",
    exportSales: "Sales CSV",
    voiceThresholdLabel: "Voice Extra Confirmation Limit (Rs)",
    saveThresholdBtn: "Save Limit",
    auditLogTitle: "Audit Log",
    auditLogEmpty: "No audit log entries yet.",
  },
  voice: {
    buttonLabel: "Munshi Assistant",
    title: "Munshi Assistant",
    subtitle: "Type in Urdu, Roman Urdu, or English",
    tapToSpeak: "Type below",
    listening: "Listening...",
    thinking: "Munshi is thinking...",
    inputPlaceholder: "Type here (e.g. Bilal 500 udhaar)...",
    sendBtn: "Send",
    confirmYes: "ہاں (Haan)",
    confirmNo: "نہیں (Nahi)",
    speakAgain: "دوبارہ بولو (Dobara bolo)",
    extraConfirmTitle: "High Amount Confirmation",
    extraConfirmPrompt: "This amount is above your threshold. Are you sure you want to save?",
    extraConfirmBtn: "Confirm & Save",
    undoBtn: "Undo",
    undoneDone: "Entry has been undone (voided).",
    beforeLabel: "Before",
    afterLabel: "After",
    udhaarAction: "Add Udhaar",
    paymentAction: "Record Payment",
    stockAction: "Stock Update",
    muteVoice: "Mute Voice",
    unmuteVoice: "Unmute Voice",
    micUnsupported: "Microphone is not supported in this browser — type below.",
  },
  landing: {
    badge: "100% Free • Built for Pakistani Kiryana Stores",
    heroTitle: "Kiryana Store Ka Digital Khata & Hisab",
    heroSubtext:
      "Replace paper registers with an easy phone khata. Track customer udhaar, fast POS sales, inventory, and daily profit — even when offline.",
    ctaPrimary: "Free Try Karein",
    ctaOpenApp: "Open My Khata",
    ctaLogin: "Sign In",
    heroImgAlt: "Munshi Kiryana Digital Khata App Icon",
    featuresTitle: "Everything Your Kiryana Shop Needs",
    features: [
      {
        title: "Khata / Udhaar",
        desc: "Record credit and payments cleanly, get credit-limit warnings, and send 1-tap WhatsApp reminders.",
      },
      {
        title: "POS / Quick Sale",
        desc: "Build fast bills with barcode scan, sell on cash or udhaar, and share receipts via WhatsApp.",
      },
      {
        title: "Stock & Low Alerts",
        desc: "Track item quantities, units, and buy/sell prices with automatic low-stock alerts.",
      },
      {
        title: "Profit & Expenses (P&L)",
        desc: "View daily, weekly, and monthly sales, COGS, shop expenses, and net profit clearly.",
      },
      {
        title: "Team Access (Roles)",
        desc: "Assign Owner, Manager, or Helper roles — helpers cannot view profit, buy prices, or exports.",
      },
      {
        title: "Works Offline",
        desc: "Keep working during internet drops; changes save on your device and sync automatically later.",
      },
    ],
    howTitle: "Kaise Kaam Karta Hai",
    steps: [
      {
        title: "1. Try Free or Create Your Shop",
        desc: "Open the synthetic Demo Store in one tap or set up your own kiryana store in 1 minute.",
      },
      {
        title: "2. Record Udhaar, Sales & Stock",
        desc: "Log customer udhaar, payments, quick POS bills, purchases, and daily shop expenses in seconds.",
      },
      {
        title: "3. Send Reminders & Close the Day",
        desc: "Follow up with overdue customers on WhatsApp and review your daily cash closing summary.",
      },
    ],
    faqTitle: "Frequently Asked Questions",
    faqs: [
      {
        q: "Is Munshi really free for kiryana shops?",
        a: "Yes, Munshi is 100% free with no monthly subscription fees for small Pakistani kiryana stores.",
      },
      {
        q: "What happens if my shop loses internet?",
        a: "Everything saves locally on your phone immediately and syncs automatically once internet returns.",
      },
      {
        q: "Is my shop data private?",
        a: "Yes. Each shop is strictly isolated so no other store can view your customers, ledger, or sales.",
      },
      {
        q: "Can I restrict what my shop helper sees?",
        a: "Yes. Helper accounts can record sales and khata entries, while profit, buy prices, and exports stay hidden.",
      },
      {
        q: "Can I undo a mistaken entry?",
        a: "Yes. Any mistaken ledger entry can be voided with a reason while preserving a full audit log.",
      },
    ],
    contactTitle: "Need Help or Have Feedback?",
    contactDesc: "Message us on WhatsApp for support or feature suggestions.",
    contactWhatsappBtn: "Contact on WhatsApp",
  },
};

export const DICTIONARIES: Record<Language, Dictionary> = {
  roman_ur: romanUr,
  ur: urdu,
  en: english,
};

export function getDictionary(lang: Language): Dictionary {
  return DICTIONARIES[lang] ?? romanUr;
}

export function getRoleLabel(lang: Language, role: ShopRole): string {
  return getDictionary(lang).roles[role];
}

export function buildWhatsappReminderTemplate(params: {
  lang: Language;
  customerName: string;
  shopName: string;
  balancePaisa: number;
}): string {
  const amountText = formatPkr(Math.max(0, params.balancePaisa));

  if (params.lang === "ur") {
    return `السلام علیکم ${params.customerName} صاحب/صاحبہ،\nامید ہے آپ خیریت سے ہوں گے۔ ${params.shopName} پر آپ کا کل بقایا ادھار ${amountText} ہے۔\nبراہِ کرم سہولت کے مطابق حساب کلیئر فرما دیں۔ جزاک اللہ۔`;
  }

  if (params.lang === "en") {
    return `Assalam-o-Alaikum ${params.customerName},\nHope you are well. Your current balance at ${params.shopName} is ${amountText}.\nKindly clear it at your convenience. JazakAllah.`;
  }

  return `Assalam-o-Alaikum ${params.customerName},\nUmeed hai aap khairiyat se honge. ${params.shopName} par aapka kul baqi hisaab ${amountText} hai.\nMeherbani farma kar sahulat ke mutabiq adaigi kar dein. JazakAllah.`;
}

/**
 * Builds the concise overdue WhatsApp reminder message for the Khata overdue cards.
 */
export function buildOverdueWhatsappReminder(params: {
  lang: Language;
  customerName: string;
  storeName: string;
  balancePaisa: number;
}): string {
  const amountText = formatPkr(Math.max(0, params.balancePaisa));

  if (params.lang === "ur") {
    return `السلام علیکم ${params.customerName}، آپ کا ${amountText} ادھار باقی ہے۔ مہربانی کر کے ادا کر دیں۔ - ${params.storeName}`;
  }

  if (params.lang === "en") {
    return `Assalam o Alaikum ${params.customerName}, your ${amountText} udhaar is pending. Please pay at your convenience. - ${params.storeName}`;
  }

  return `Assalam o Alaikum ${params.customerName}, aap ka ${amountText} udhaar baqi hai. Meherbani karke ada kar dein. - ${params.storeName}`;
}

export function buildSaleWhatsappReceipt(params: {
  lang: Language;
  shopName: string;
  customerName: string | null;
  paymentMode: "cash" | "udhaar" | "split";
  lines: { item_name: string; qty: number; line_total_paisa: number }[];
  discountPaisa: number;
  totalPaisa: number;
}): string {
  const itemLines = params.lines
    .map((l) => `• ${l.item_name} x${l.qty} = ${formatPkr(l.line_total_paisa)}`)
    .join("\n");

  const modeText =
    params.paymentMode === "udhaar"
      ? params.lang === "ur"
        ? "ادھار"
        : "Udhaar"
      : params.lang === "ur"
        ? "نقد"
        : "Cash";

  return [
    `*${params.shopName}*`,
    params.customerName ? `Customer: ${params.customerName}` : null,
    `Mode: ${modeText}`,
    "---",
    itemLines,
    params.discountPaisa > 0 ? `Discount: -${formatPkr(params.discountPaisa)}` : null,
    `*Total: ${formatPkr(params.totalPaisa)}*`,
    "JazakAllah!",
  ]
    .filter(Boolean)
    .join("\n");
}

export function buildClosingWhatsappSummary(params: {
  shopName: string;
  dateIso: string;
  cashSalesPaisa: number;
  udhaarGivenPaisa: number;
  paymentsReceivedPaisa: number;
  expensesPaisa: number;
  netCashDrawerPaisa: number;
  lowStockNames: string[];
}): string {
  return [
    `*${params.shopName} — Daily Closing (${params.dateIso})*`,
    `Cash Sales: ${formatPkr(params.cashSalesPaisa)}`,
    `Udhaar Given: ${formatPkr(params.udhaarGivenPaisa)}`,
    `Udhaar Wasooli: ${formatPkr(params.paymentsReceivedPaisa)}`,
    `Expenses: ${formatPkr(params.expensesPaisa)}`,
    `*Est. Cash in Drawer: ${formatPkr(params.netCashDrawerPaisa)}*`,
    params.lowStockNames.length > 0
      ? `Low Stock: ${params.lowStockNames.join(", ")}`
      : "Low Stock: None",
  ].join("\n");
}
