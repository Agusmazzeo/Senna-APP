export interface ShotlistItem {
  id: string;
  slug: string;
  name: string;
  description: string | null;
  avatar_cdn_url: string | null;
  display_order: number;
  is_required: boolean;
}

export interface Shotlist {
  id: string;
  name: string;
  slug: string;
  items: ShotlistItem[];
}
