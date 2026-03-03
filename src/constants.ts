import { 
  Briefcase, 
  GraduationCap, 
  Store, 
  Flower, 
  Dumbbell, 
  Music, 
  Palette, 
  Stethoscope, 
  ChefHat, 
  Plane, 
  Mountain, 
  Sparkles,
  Camera,
  Layers,
  Zap,
  ShieldCheck
} from 'lucide-react';

export const PRESETS = [
  { id: 'business', name: 'Doanh nhân', icon: Briefcase, description: 'Suit, văn phòng kính, city night' },
  { id: 'teacher', name: 'Giáo viên', icon: GraduationCap, description: 'Áo sơ mi/vest nhẹ, lớp học, bảng viết' },
  { id: 'merchant', name: 'Thương gia', icon: Store, description: 'Smart-casual, quán cafe, laptop' },
  { id: 'aodai', name: 'Áo dài', icon: Flower, description: 'Truyền thống, phố cổ/hoa sen' },
  { id: 'sports', name: 'Thể thao', icon: Dumbbell, description: 'Running/gym, sân vận động' },
  { id: 'hiphop', name: 'Hiphop', icon: Music, description: 'Streetwear, graffiti, neon' },
  { id: 'artist', name: 'Nghệ sĩ', icon: Palette, description: 'Studio, ánh đèn sân khấu' },
  { id: 'doctor', name: 'Bác sĩ', icon: Stethoscope, description: 'Blouse, bệnh viện sạch' },
  { id: 'chef', name: 'Đầu bếp', icon: ChefHat, description: 'Bếp mở, apron, lửa bếp' },
  { id: 'pilot', name: 'Phi công', icon: Plane, description: 'Uniform, sân bay, cabin' },
  { id: 'travel', name: 'Du lịch', icon: Mountain, description: 'Outdoor, núi/biển, balo' },
  { id: 'korean', name: 'Tối giản Hàn Quốc', icon: Sparkles, description: 'Minimal, tone be/white, studio' },
];

export const CAMERA_ANGLES = [
  { id: 'front', name: 'Chính diện' },
  { id: 'left-30', name: 'Trái 30°' },
  { id: 'left-45', name: 'Trái 45°' },
  { id: 'right-30', name: 'Phải 30°' },
  { id: 'right-45', name: 'Phải 45°' },
  { id: 'top-down', name: 'Trên xuống' },
  { id: 'low-angle', name: 'Dưới lên' },
  { id: 'dutch-tilt', name: 'Nghiêng 45°' },
];

export const FRAMING = [
  { id: 'close-up', name: 'Cận mặt' },
  { id: 'waist-up', name: 'Bán thân' },
  { id: 'full-body', name: 'Toàn thân' },
];

export const COLOR_THEMES = [
  { id: 'luxury', name: 'Luxury' },
  { id: 'pastel', name: 'Pastel' },
  { id: 'monochrome', name: 'Monochrome' },
  { id: 'neon', name: 'Neon' },
  { id: 'earth-tone', name: 'Earth tone' },
];

export const LIGHTING = [
  { id: 'studio', name: 'Studio' },
  { id: 'daylight', name: 'Daylight' },
  { id: 'neon', name: 'Neon' },
  { id: 'sunset', name: 'Sunset' },
];
