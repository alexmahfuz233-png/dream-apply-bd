export interface DivisionOption {
  en: string;
  bn: string;
  districts: { en: string; bn: string }[];
}

export const BD_DIVISIONS: DivisionOption[] = [
  {
    en: 'Dhaka',
    bn: 'ঢাকা',
    districts: [
      { en: 'Dhaka', bn: 'ঢাকা' },
      { en: 'Gazipur', bn: 'গাজীপুর' },
      { en: 'Narayanganj', bn: 'নারায়ণগঞ্জ' },
      { en: 'Narsingdi', bn: 'নরসিংদী' },
      { en: 'Manikganj', bn: 'মানিকগঞ্জ' },
      { en: 'Munshiganj', bn: 'মুন্সিগঞ্জ' },
      { en: 'Tangail', bn: 'টাঙ্গাইল' },
      { en: 'Kishoreganj', bn: 'কিশোরগঞ্জ' },
      { en: 'Faridpur', bn: 'ফরিদপুর' },
      { en: 'Gopalganj', bn: 'গোপালগঞ্জ' },
      { en: 'Madaripur', bn: 'মাদারীপুর' },
      { en: 'Rajbari', bn: 'রাজবাড়ী' },
      { en: 'Shariatpur', bn: 'শরীয়তপুর' },
    ],
  },
  {
    en: 'Chattogram',
    bn: 'চট্টগ্রাম',
    districts: [
      { en: 'Chattogram', bn: 'চট্টগ্রাম' },
      { en: "Cox's Bazar", bn: 'কক্সবাজার' },
      { en: 'Cumilla', bn: 'কুমিল্লা' },
      { en: 'Feni', bn: 'ফেনী' },
      { en: 'Brahmanbaria', bn: 'ব্রাহ্মণবাড়িয়া' },
      { en: 'Noakhali', bn: 'নোয়াখালী' },
      { en: 'Lakshmipur', bn: 'লক্ষ্মীপুর' },
      { en: 'Chandpur', bn: 'চাঁদপুর' },
      { en: 'Rangamati', bn: 'রাঙ্গামাটি' },
      { en: 'Bandarban', bn: 'বান্দরবান' },
      { en: 'Khagrachhari', bn: 'খাগড়াছড়ি' },
    ],
  },
  {
    en: 'Rajshahi',
    bn: 'রাজশাহী',
    districts: [
      { en: 'Rajshahi', bn: 'রাজশাহী' },
      { en: 'Bogura', bn: 'বগুড়া' },
      { en: 'Pabna', bn: 'পাবনা' },
      { en: 'Sirajganj', bn: 'সিরাজগঞ্জ' },
      { en: 'Naogaon', bn: 'নওগাঁ' },
      { en: 'Natore', bn: 'নাটোর' },
      { en: 'Chapainawabganj', bn: 'চাঁপাইনবাবগঞ্জ' },
      { en: 'Joypurhat', bn: 'জয়পুরহাট' },
    ],
  },
  {
    en: 'Khulna',
    bn: 'খুলনা',
    districts: [
      { en: 'Khulna', bn: 'খুলনা' },
      { en: 'Jashore', bn: 'যশোর' },
      { en: 'Satkhira', bn: 'সাতক্ষীরা' },
      { en: 'Bagerhat', bn: 'বাগেরহাট' },
      { en: 'Kushtia', bn: 'কুষ্টিয়া' },
      { en: 'Jhenaidah', bn: 'ঝিনাইদহ' },
      { en: 'Chuadanga', bn: 'চুয়াডাঙ্গা' },
      { en: 'Meherpur', bn: 'মেহেরপুর' },
      { en: 'Magura', bn: 'মাগুরা' },
      { en: 'Narail', bn: 'নড়াইল' },
    ],
  },
  {
    en: 'Sylhet',
    bn: 'সিলেট',
    districts: [
      { en: 'Sylhet', bn: 'সিলেট' },
      { en: 'Moulvibazar', bn: 'মৌলভীবাজার' },
      { en: 'Habiganj', bn: 'হবিগঞ্জ' },
      { en: 'Sunamganj', bn: 'সুনামগঞ্জ' },
    ],
  },
  {
    en: 'Barishal',
    bn: 'বরিশাল',
    districts: [
      { en: 'Barishal', bn: 'বরিশাল' },
      { en: 'Patuakhali', bn: 'পটুয়াখালী' },
      { en: 'Bhola', bn: 'ভোলা' },
      { en: 'Pirojpur', bn: 'পিরোজপুর' },
      { en: 'Jhalokati', bn: 'ঝালকাঠি' },
      { en: 'Barguna', bn: 'বরগুনা' },
    ],
  },
  {
    en: 'Rangpur',
    bn: 'রংপুর',
    districts: [
      { en: 'Rangpur', bn: 'রংপুর' },
      { en: 'Dinajpur', bn: 'দিনাজপুর' },
      { en: 'Kurigram', bn: 'কুড়িগ্রাম' },
      { en: 'Gaibandha', bn: 'গাইবান্ধা' },
      { en: 'Lalmonirhat', bn: 'লালমনিরহাট' },
      { en: 'Nilphamari', bn: 'নীলফামারী' },
      { en: 'Thakurgaon', bn: 'ঠাকুরগাঁও' },
      { en: 'Panchagarh', bn: 'পঞ্চগড়' },
    ],
  },
  {
    en: 'Mymensingh',
    bn: 'ময়মনসিংহ',
    districts: [
      { en: 'Mymensingh', bn: 'ময়মনসিংহ' },
      { en: 'Jamalpur', bn: 'জামালপুর' },
      { en: 'Netrokona', bn: 'নেত্রকোনা' },
      { en: 'Sherpur', bn: 'শেরপুর' },
    ],
  },
];
