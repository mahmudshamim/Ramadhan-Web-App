export type CityOption = {
  name: string;
  bnName: string;
  division: string;
  country: string;
  lat: number;
  lon: number;
  /** Official Islamic Foundation minute offset relative to Dhaka */
  sehriOffsetMin: number;
  iftarOffsetMin: number;
};

export const BANGLADESH_64_DISTRICTS: CityOption[] = [
  // Dhaka Division (13)
  { name: "Dhaka", bnName: "ঢাকা", division: "Dhaka", country: "Bangladesh", lat: 23.8103, lon: 90.4125, sehriOffsetMin: 0, iftarOffsetMin: 0 },
  { name: "Gazipur", bnName: "গাজীপুর", division: "Dhaka", country: "Bangladesh", lat: 23.9999, lon: 90.4203, sehriOffsetMin: 0, iftarOffsetMin: 0 },
  { name: "Narayanganj", bnName: "নারায়ণগঞ্জ", division: "Dhaka", country: "Bangladesh", lat: 23.6238, lon: 90.5000, sehriOffsetMin: -1, iftarOffsetMin: 0 },
  { name: "Narsingdi", bnName: "নরসিংদী", division: "Dhaka", country: "Bangladesh", lat: 23.9322, lon: 90.7151, sehriOffsetMin: -2, iftarOffsetMin: -1 },
  { name: "Munshiganj", bnName: "মুন্সিগঞ্জ", division: "Dhaka", country: "Bangladesh", lat: 23.5422, lon: 90.5305, sehriOffsetMin: 0, iftarOffsetMin: 0 },
  { name: "Manikganj", bnName: "মানিকগঞ্জ", division: "Dhaka", country: "Bangladesh", lat: 23.8617, lon: 90.0003, sehriOffsetMin: 2, iftarOffsetMin: 2 },
  { name: "Tangail", bnName: "টাঙ্গাইল", division: "Dhaka", country: "Bangladesh", lat: 24.2513, lon: 89.9167, sehriOffsetMin: 2, iftarOffsetMin: 2 },
  { name: "Kishoreganj", bnName: "কিশোরগঞ্জ", division: "Dhaka", country: "Bangladesh", lat: 24.4449, lon: 90.7766, sehriOffsetMin: -2, iftarOffsetMin: -2 },
  { name: "Faridpur", bnName: "ফরিদপুর", division: "Dhaka", country: "Bangladesh", lat: 23.6071, lon: 89.8429, sehriOffsetMin: 2, iftarOffsetMin: 2 },
  { name: "Rajbari", bnName: "রাজবাড়ী", division: "Dhaka", country: "Bangladesh", lat: 23.7574, lon: 89.6445, sehriOffsetMin: 3, iftarOffsetMin: 3 },
  { name: "Gopalganj", bnName: "গোপালগঞ্জ", division: "Dhaka", country: "Bangladesh", lat: 23.0051, lon: 89.8266, sehriOffsetMin: 3, iftarOffsetMin: 2 },
  { name: "Madaripur", bnName: "মাদারীপুর", division: "Dhaka", country: "Bangladesh", lat: 23.1641, lon: 90.1897, sehriOffsetMin: 1, iftarOffsetMin: 1 },
  { name: "Shariatpur", bnName: "শরীয়তপুর", division: "Dhaka", country: "Bangladesh", lat: 23.2423, lon: 90.4348, sehriOffsetMin: 0, iftarOffsetMin: 0 },

  // Chattogram Division (11)
  { name: "Chattogram", bnName: "চট্টগ্রাম", division: "Chattogram", country: "Bangladesh", lat: 22.3569, lon: 91.7832, sehriOffsetMin: -5, iftarOffsetMin: -6 },
  { name: "Cox's Bazar", bnName: "কক্সবাজার", division: "Chattogram", country: "Bangladesh", lat: 21.4272, lon: 92.0058, sehriOffsetMin: -5, iftarOffsetMin: -7 },
  { name: "Cumilla", bnName: "কুমিল্লা", division: "Chattogram", country: "Bangladesh", lat: 23.4607, lon: 91.1809, sehriOffsetMin: -3, iftarOffsetMin: -3 },
  { name: "Brahmanbaria", bnName: "ব্রাহ্মণবাড়িয়া", division: "Chattogram", country: "Bangladesh", lat: 23.9571, lon: 91.1119, sehriOffsetMin: -3, iftarOffsetMin: -3 },
  { name: "Chandpur", bnName: "চাঁদপুর", division: "Chattogram", country: "Bangladesh", lat: 23.2333, lon: 90.6713, sehriOffsetMin: -1, iftarOffsetMin: -1 },
  { name: "Feni", bnName: "ফেনী", division: "Chattogram", country: "Bangladesh", lat: 23.0159, lon: 91.3976, sehriOffsetMin: -4, iftarOffsetMin: -4 },
  { name: "Noakhali", bnName: "নোয়াখালী", division: "Chattogram", country: "Bangladesh", lat: 22.8696, lon: 91.0994, sehriOffsetMin: -2, iftarOffsetMin: -3 },
  { name: "Lakshmipur", bnName: "লক্ষ্মীপুর", division: "Chattogram", country: "Bangladesh", lat: 22.9425, lon: 90.8412, sehriOffsetMin: -1, iftarOffsetMin: -2 },
  { name: "Rangamati", bnName: "রাঙামাটি", division: "Chattogram", country: "Bangladesh", lat: 22.6533, lon: 92.1753, sehriOffsetMin: -7, iftarOffsetMin: -7 },
  { name: "Khagrachhari", bnName: "খাগড়াছড়ি", division: "Chattogram", country: "Bangladesh", lat: 23.1193, lon: 91.9847, sehriOffsetMin: -6, iftarOffsetMin: -6 },
  { name: "Bandarban", bnName: "বান্দরবান", division: "Chattogram", country: "Bangladesh", lat: 22.1953, lon: 92.2184, sehriOffsetMin: -7, iftarOffsetMin: -8 },

  // Sylhet Division (4)
  { name: "Sylhet", bnName: "সিলেট", division: "Sylhet", country: "Bangladesh", lat: 24.8949, lon: 91.8687, sehriOffsetMin: -7, iftarOffsetMin: -5 },
  { name: "Moulvibazar", bnName: "মৌলভীবাজার", division: "Sylhet", country: "Bangladesh", lat: 24.4829, lon: 91.7774, sehriOffsetMin: -6, iftarOffsetMin: -5 },
  { name: "Habiganj", bnName: "হবিগঞ্জ", division: "Sylhet", country: "Bangladesh", lat: 24.3749, lon: 91.4155, sehriOffsetMin: -5, iftarOffsetMin: -4 },
  { name: "Sunamganj", bnName: "সুনামগঞ্জ", division: "Sylhet", country: "Bangladesh", lat: 25.0658, lon: 91.3950, sehriOffsetMin: -5, iftarOffsetMin: -3 },

  // Rajshahi Division (8)
  { name: "Rajshahi", bnName: "রাজশাহী", division: "Rajshahi", country: "Bangladesh", lat: 24.3636, lon: 88.6241, sehriOffsetMin: 7, iftarOffsetMin: 8 },
  { name: "Bogura", bnName: "বগুড়া", division: "Rajshahi", country: "Bangladesh", lat: 24.8465, lon: 89.3776, sehriOffsetMin: 4, iftarOffsetMin: 5 },
  { name: "Pabna", bnName: "পাবনা", division: "Rajshahi", country: "Bangladesh", lat: 24.0063, lon: 89.2372, sehriOffsetMin: 5, iftarOffsetMin: 5 },
  { name: "Sirajganj", bnName: "সিরাজগঞ্জ", division: "Rajshahi", country: "Bangladesh", lat: 24.4534, lon: 89.7007, sehriOffsetMin: 3, iftarOffsetMin: 3 },
  { name: "Natore", bnName: "নাটোর", division: "Rajshahi", country: "Bangladesh", lat: 24.4206, lon: 89.0003, sehriOffsetMin: 5, iftarOffsetMin: 6 },
  { name: "Naogaon", bnName: "নওগাঁ", division: "Rajshahi", country: "Bangladesh", lat: 24.7936, lon: 88.9318, sehriOffsetMin: 6, iftarOffsetMin: 7 },
  { name: "Chapainawabganj", bnName: "চাঁপাইনবাবগঞ্জ", division: "Rajshahi", country: "Bangladesh", lat: 24.5965, lon: 88.2775, sehriOffsetMin: 8, iftarOffsetMin: 9 },
  { name: "Joypurhat", bnName: "জয়পুরহাট", division: "Rajshahi", country: "Bangladesh", lat: 25.0968, lon: 89.0227, sehriOffsetMin: 5, iftarOffsetMin: 6 },

  // Khulna Division (10)
  { name: "Khulna", bnName: "খুলনা", division: "Khulna", country: "Bangladesh", lat: 22.8456, lon: 89.5403, sehriOffsetMin: 4, iftarOffsetMin: 3 },
  { name: "Jashore", bnName: "যশোর", division: "Khulna", country: "Bangladesh", lat: 23.1664, lon: 89.2081, sehriOffsetMin: 5, iftarOffsetMin: 5 },
  { name: "Satkhira", bnName: "সাতক্ষীরা", division: "Khulna", country: "Bangladesh", lat: 22.7185, lon: 89.0705, sehriOffsetMin: 6, iftarOffsetMin: 5 },
  { name: "Bagerhat", bnName: "বাগেরহাট", division: "Khulna", country: "Bangladesh", lat: 22.6516, lon: 89.7859, sehriOffsetMin: 3, iftarOffsetMin: 2 },
  { name: "Kushtia", bnName: "কুষ্টিয়া", division: "Khulna", country: "Bangladesh", lat: 23.9013, lon: 89.1205, sehriOffsetMin: 5, iftarOffsetMin: 5 },
  { name: "Jhenaidah", bnName: "ঝিনাইদহ", division: "Khulna", country: "Bangladesh", lat: 23.5448, lon: 89.1539, sehriOffsetMin: 5, iftarOffsetMin: 5 },
  { name: "Magura", bnName: "মাগুরা", division: "Khulna", country: "Bangladesh", lat: 23.4873, lon: 89.4199, sehriOffsetMin: 4, iftarOffsetMin: 4 },
  { name: "Narail", bnName: "নড়াইল", division: "Khulna", country: "Bangladesh", lat: 23.1725, lon: 89.5127, sehriOffsetMin: 4, iftarOffsetMin: 3 },
  { name: "Chuadanga", bnName: "চুয়াডাঙ্গা", division: "Khulna", country: "Bangladesh", lat: 23.6402, lon: 88.8418, sehriOffsetMin: 6, iftarOffsetMin: 6 },
  { name: "Meherpur", bnName: "মেহেরপুর", division: "Khulna", country: "Bangladesh", lat: 23.7622, lon: 88.6318, sehriOffsetMin: 7, iftarOffsetMin: 7 },

  // Barishal Division (6)
  { name: "Barishal", bnName: "বরিশাল", division: "Barishal", country: "Bangladesh", lat: 22.7010, lon: 90.3535, sehriOffsetMin: 1, iftarOffsetMin: 0 },
  { name: "Patuakhali", bnName: "পটুয়াখালী", division: "Barishal", country: "Bangladesh", lat: 22.3596, lon: 90.3299, sehriOffsetMin: 1, iftarOffsetMin: 0 },
  { name: "Bhola", bnName: "ভোলা", division: "Barishal", country: "Bangladesh", lat: 22.6859, lon: 90.6482, sehriOffsetMin: 0, iftarOffsetMin: -1 },
  { name: "Pirojpur", bnName: "পিরোজপুর", division: "Barishal", country: "Bangladesh", lat: 22.5841, lon: 89.9720, sehriOffsetMin: 2, iftarOffsetMin: 1 },
  { name: "Jhalokathi", bnName: "ঝালকাঠি", division: "Barishal", country: "Bangladesh", lat: 22.6406, lon: 90.1987, sehriOffsetMin: 1, iftarOffsetMin: 0 },
  { name: "Barguna", bnName: "বরগুনা", division: "Barishal", country: "Bangladesh", lat: 22.1592, lon: 90.1255, sehriOffsetMin: 2, iftarOffsetMin: 0 },

  // Rangpur Division (8)
  { name: "Rangpur", bnName: "রংপুর", division: "Rangpur", country: "Bangladesh", lat: 25.7439, lon: 89.2752, sehriOffsetMin: 4, iftarOffsetMin: 6 },
  { name: "Dinajpur", bnName: "দিনাজপুর", division: "Rangpur", country: "Bangladesh", lat: 25.6217, lon: 88.6355, sehriOffsetMin: 6, iftarOffsetMin: 8 },
  { name: "Thakurgaon", bnName: "ঠাকুরগাঁও", division: "Rangpur", country: "Bangladesh", lat: 26.0337, lon: 88.4617, sehriOffsetMin: 7, iftarOffsetMin: 9 },
  { name: "Panchagarh", bnName: "পঞ্চগড়", division: "Rangpur", country: "Bangladesh", lat: 26.3411, lon: 88.5542, sehriOffsetMin: 6, iftarOffsetMin: 9 },
  { name: "Nilphamari", bnName: "নীলফামারী", division: "Rangpur", country: "Bangladesh", lat: 25.9318, lon: 88.8560, sehriOffsetMin: 5, iftarOffsetMin: 8 },
  { name: "Lalmonirhat", bnName: "লালমনিরহাট", division: "Rangpur", country: "Bangladesh", lat: 25.9923, lon: 89.2847, sehriOffsetMin: 4, iftarOffsetMin: 6 },
  { name: "Kurigram", bnName: "কুড়িগ্রাম", division: "Rangpur", country: "Bangladesh", lat: 25.8054, lon: 89.6362, sehriOffsetMin: 2, iftarOffsetMin: 5 },
  { name: "Gaibandha", bnName: "গাইবান্ধা", division: "Rangpur", country: "Bangladesh", lat: 25.3288, lon: 89.5281, sehriOffsetMin: 3, iftarOffsetMin: 4 },

  // Mymensingh Division (4)
  { name: "Mymensingh", bnName: "ময়মনসিংহ", division: "Mymensingh", country: "Bangladesh", lat: 24.7471, lon: 90.4203, sehriOffsetMin: -1, iftarOffsetMin: 0 },
  { name: "Jamalpur", bnName: "জামালপুর", division: "Mymensingh", country: "Bangladesh", lat: 24.9375, lon: 89.9378, sehriOffsetMin: 1, iftarOffsetMin: 2 },
  { name: "Sherpur", bnName: "শেরপুর", division: "Mymensingh", country: "Bangladesh", lat: 25.0205, lon: 90.0153, sehriOffsetMin: 1, iftarOffsetMin: 2 },
  { name: "Netrokona", bnName: "নেত্রকোণা", division: "Mymensingh", country: "Bangladesh", lat: 24.8710, lon: 90.7279, sehriOffsetMin: -2, iftarOffsetMin: -1 }
];

export const CITY_OPTIONS: CityOption[] = BANGLADESH_64_DISTRICTS;

export function findDistrictByName(name?: string): CityOption | undefined {
  if (!name) return undefined;
  const q = name.trim().toLowerCase();
  return BANGLADESH_64_DISTRICTS.find(
    (d) => d.name.toLowerCase() === q || d.bnName === name.trim()
  );
}

export function findNearestDistrict(lat: number, lon: number): CityOption {
  let nearest = BANGLADESH_64_DISTRICTS[0];
  let bestDistSq = Infinity;
  for (const d of BANGLADESH_64_DISTRICTS) {
    const distSq = (d.lat - lat) ** 2 + (d.lon - lon) ** 2;
    if (distSq < bestDistSq) {
      bestDistSq = distSq;
      nearest = d;
    }
  }
  return nearest;
}

export function searchDistricts(query: string): CityOption[] {
  const q = query.trim().toLowerCase();
  if (!q) return BANGLADESH_64_DISTRICTS;
  return BANGLADESH_64_DISTRICTS.filter(
    (d) =>
      d.name.toLowerCase().includes(q) ||
      d.bnName.includes(query.trim()) ||
      d.division.toLowerCase().includes(q)
  );
}
