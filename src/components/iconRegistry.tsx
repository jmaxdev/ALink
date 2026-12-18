import type { ComponentType } from "react";
import {
  Award,
  Bell,
  BookOpen,
  Briefcase,
  Building2,
  Camera,
  Clock,
  Cloud,
  Code2,
  Coffee,
  Compass,
  Cpu,
  CreditCard,
  Crown,
  Database,
  Dumbbell,
  Film,
  Fingerprint,
  FolderLock,
  Gamepad2,
  Gift,
  Globe,
  GraduationCap,
  HardDrive,
  Headphones,
  Heart,
  HeartPulse,
  House,
  KeyRound,
  Landmark,
  Library,
  Lock,
  Mail,
  MapPin,
  Mic,
  Music,
  Newspaper,
  Palette,
  PawPrint,
  PiggyBank,
  Plane,
  Rocket,
  Scale,
  ScanFace,
  Send,
  Server,
  Shield,
  ShoppingBag,
  Smartphone,
  Star,
  Store,
  Terminal,
  Ticket,
  Trophy,
  Truck,
  User,
  Users,
  Utensils,
  Vault,
  Wallet,
  Wifi,
  Wrench,
  Zap,
} from "lucide-react";
import {
  FaAmazon,
  FaAws,
  FaItchIo,
  FaLinkedin,
  FaMicrosoft,
  FaSlack,
  FaXbox,
} from "react-icons/fa6";
import {
  Si1Password,
  SiAirbnb,
  SiAirtable,
  SiAmericanexpress,
  SiApple,
  SiAppstore,
  SiApplemusic,
  SiAsana,
  SiBehance,
  SiBinance,
  SiBitbucket,
  SiBitwarden,
  SiBluesky,
  SiBookingdotcom,
  SiClickup,
  SiCloudflare,
  SiCloudinary,
  SiCoinbase,
  SiCrunchyroll,
  SiDashlane,
  SiDeezer,
  SiDevdotto,
  SiDigitalocean,
  SiDiscord,
  SiDocker,
  SiDribbble,
  SiDropbox,
  SiEpicgames,
  SiFacebook,
  SiFigma,
  SiFirebase,
  SiFortnite,
  SiFramer,
  SiGhost,
  SiGithub,
  SiGitlab,
  SiGmail,
  SiGogdotcom,
  SiGodaddy,
  SiGoogle,
  SiGooglecloud,
  SiGoogledrive,
  SiGoogleplay,
  SiGraphql,
  SiHashnode,
  SiHbo,
  SiIcloud,
  SiIfood,
  SiInstagram,
  SiJira,
  SiKick,
  SiKofi,
  SiLastpass,
  SiLine,
  SiLinear,
  SiMastodon,
  SiMastercard,
  SiMedium,
  SiMercadopago,
  SiMessenger,
  SiMiro,
  SiMongodb,
  SiMysql,
  SiNamecheap,
  SiNeon,
  SiNetflix,
  SiNetlify,
  SiNotion,
  SiNpm,
  SiNubank,
  SiPaypal,
  SiPatreon,
  SiPinterest,
  SiPlanetscale,
  SiPlaystation,
  SiPostgresql,
  SiPrisma,
  SiProton,
  SiRailway,
  SiReddit,
  SiRedis,
  SiRender,
  SiRiotgames,
  SiRoblox,
  SiRockstargames,
  SiShopify,
  SiSignal,
  SiSnapchat,
  SiSoundcloud,
  SiSpotify,
  SiSquarespace,
  SiStackoverflow,
  SiSteam,
  SiStripe,
  SiSubstack,
  SiSupabase,
  SiTelegram,
  SiThreads,
  SiTidal,
  SiTiktok,
  SiTrello,
  SiTumblr,
  SiTwitch,
  SiUber,
  SiUbisoft,
  SiVercel,
  SiVimeo,
  SiVisa,
  SiVk,
  SiVultr,
  SiWechat,
  SiWebflow,
  SiWhatsapp,
  SiWix,
  SiWordpress,
  SiX,
  SiYoutube,
  SiZapier,
} from "react-icons/si";
import {
  TbBrandDisney,
  TbBrandOffice,
  TbBrandOnedrive,
  TbBrandTwilio,
  TbBrandWindows,
} from "react-icons/tb";

export type OtpIconComponent = ComponentType<{ className?: string }>;

export type IconCategory = "social" | "servicios" | "general";

export interface IconOption {
  id: string;
  label: string;
  category: IconCategory;
  Icon: OtpIconComponent;
  aliases?: string[];
}

export interface ColorOption {
  id: string;
  label: string;
  hex: string;
  swatchClass: string;
  textClass: string;
  badgeClass: string;
  borderHoverClass: string;
}

export const ICON_OPTIONS: IconOption[] = [
  // Redes sociales
  { id: "discord", label: "Discord", category: "social", Icon: SiDiscord },
  { id: "x", label: "X / Twitter", category: "social", Icon: SiX, aliases: ["twitter"] },
  { id: "instagram", label: "Instagram", category: "social", Icon: SiInstagram },
  { id: "facebook", label: "Facebook", category: "social", Icon: SiFacebook },
  { id: "tiktok", label: "TikTok", category: "social", Icon: SiTiktok },
  { id: "youtube", label: "YouTube", category: "social", Icon: SiYoutube },
  { id: "reddit", label: "Reddit", category: "social", Icon: SiReddit },
  { id: "linkedin", label: "LinkedIn", category: "social", Icon: FaLinkedin },
  { id: "telegram", label: "Telegram", category: "social", Icon: SiTelegram },
  { id: "whatsapp", label: "WhatsApp", category: "social", Icon: SiWhatsapp, aliases: ["wsp"] },
  { id: "twitch", label: "Twitch", category: "social", Icon: SiTwitch },
  { id: "threads", label: "Threads", category: "social", Icon: SiThreads },
  { id: "bluesky", label: "Bluesky", category: "social", Icon: SiBluesky, aliases: ["bsky"] },
  { id: "mastodon", label: "Mastodon", category: "social", Icon: SiMastodon },
  { id: "pinterest", label: "Pinterest", category: "social", Icon: SiPinterest },
  { id: "snapchat", label: "Snapchat", category: "social", Icon: SiSnapchat },
  { id: "vk", label: "VK", category: "social", Icon: SiVk, aliases: ["vkontakte"] },
  { id: "wechat", label: "WeChat", category: "social", Icon: SiWechat, aliases: ["weixin"] },
  { id: "line", label: "LINE", category: "social", Icon: SiLine },
  { id: "signal", label: "Signal", category: "social", Icon: SiSignal },
  { id: "messenger", label: "Messenger", category: "social", Icon: SiMessenger },
  { id: "tumblr", label: "Tumblr", category: "social", Icon: SiTumblr },
  { id: "dribbble", label: "Dribbble", category: "social", Icon: SiDribbble },
  { id: "behance", label: "Behance", category: "social", Icon: SiBehance },
  { id: "vimeo", label: "Vimeo", category: "social", Icon: SiVimeo },
  { id: "kick", label: "Kick", category: "social", Icon: SiKick },
  { id: "patreon", label: "Patreon", category: "social", Icon: SiPatreon },
  { id: "kofi", label: "Ko-fi", category: "social", Icon: SiKofi },
  { id: "medium", label: "Medium", category: "social", Icon: SiMedium },
  { id: "substack", label: "Substack", category: "social", Icon: SiSubstack },
  { id: "wordpress", label: "WordPress", category: "social", Icon: SiWordpress },

  // Servicios y marcas
  { id: "google", label: "Google", category: "servicios", Icon: SiGoogle },
  { id: "github", label: "GitHub", category: "servicios", Icon: SiGithub },
  { id: "microsoft", label: "Microsoft", category: "servicios", Icon: FaMicrosoft, aliases: ["microsoft 365", "office 365"] },
  { id: "apple", label: "Apple", category: "servicios", Icon: SiApple, aliases: ["apple id"] },
  { id: "gmail", label: "Gmail", category: "servicios", Icon: SiGmail, aliases: ["google mail"] },
  { id: "googlecloud", label: "Google Cloud", category: "servicios", Icon: SiGooglecloud, aliases: ["gcp"] },
  { id: "googledrive", label: "Google Drive", category: "servicios", Icon: SiGoogledrive, aliases: ["drive"] },
  { id: "googleplay", label: "Google Play", category: "servicios", Icon: SiGoogleplay },
  { id: "outlook", label: "Outlook / Office", category: "servicios", Icon: TbBrandOffice, aliases: ["outlook", "office", "microsoft outlook", "microsoft office"] },
  { id: "onedrive", label: "OneDrive", category: "servicios", Icon: TbBrandOnedrive, aliases: ["microsoft onedrive"] },
  { id: "icloud", label: "iCloud", category: "servicios", Icon: SiIcloud },
  { id: "appstore", label: "App Store", category: "servicios", Icon: SiAppstore, aliases: ["apple store"] },
  { id: "windows", label: "Windows", category: "servicios", Icon: TbBrandWindows },
  { id: "cloudflare", label: "Cloudflare", category: "servicios", Icon: SiCloudflare },
  { id: "aws", label: "AWS", category: "servicios", Icon: FaAws, aliases: ["amazon web services"] },
  { id: "amazon", label: "Amazon", category: "servicios", Icon: FaAmazon },
  { id: "proton", label: "Proton", category: "servicios", Icon: SiProton, aliases: ["proton mail", "protonmail"] },
  { id: "gitlab", label: "GitLab", category: "servicios", Icon: SiGitlab },
  { id: "bitbucket", label: "Bitbucket", category: "servicios", Icon: SiBitbucket },
  { id: "vercel", label: "Vercel", category: "servicios", Icon: SiVercel },
  { id: "netlify", label: "Netlify", category: "servicios", Icon: SiNetlify },
  { id: "supabase", label: "Supabase", category: "servicios", Icon: SiSupabase },
  { id: "firebase", label: "Firebase", category: "servicios", Icon: SiFirebase },
  { id: "airtable", label: "Airtable", category: "servicios", Icon: SiAirtable },
  { id: "zapier", label: "Zapier", category: "servicios", Icon: SiZapier },
  { id: "docker", label: "Docker", category: "servicios", Icon: SiDocker },
  { id: "npm", label: "npm", category: "servicios", Icon: SiNpm },
  { id: "linear", label: "Linear", category: "servicios", Icon: SiLinear },
  { id: "notion", label: "Notion", category: "servicios", Icon: SiNotion },
  { id: "figma", label: "Figma", category: "servicios", Icon: SiFigma },
  { id: "framer", label: "Framer", category: "servicios", Icon: SiFramer },
  { id: "webflow", label: "Webflow", category: "servicios", Icon: SiWebflow },
  { id: "wix", label: "Wix", category: "servicios", Icon: SiWix },
  { id: "squarespace", label: "Squarespace", category: "servicios", Icon: SiSquarespace },
  { id: "slack", label: "Slack", category: "servicios", Icon: FaSlack },
  { id: "dropbox", label: "Dropbox", category: "servicios", Icon: SiDropbox },
  { id: "cloudinary", label: "Cloudinary", category: "servicios", Icon: SiCloudinary },
  { id: "digitalocean", label: "DigitalOcean", category: "servicios", Icon: SiDigitalocean, aliases: ["digital ocean"] },
  { id: "vultr", label: "Vultr", category: "servicios", Icon: SiVultr },
  { id: "render", label: "Render", category: "servicios", Icon: SiRender },
  { id: "railway", label: "Railway", category: "servicios", Icon: SiRailway },
  { id: "planetscale", label: "PlanetScale", category: "servicios", Icon: SiPlanetscale },
  { id: "neon", label: "Neon", category: "servicios", Icon: SiNeon },
  { id: "mongodb", label: "MongoDB", category: "servicios", Icon: SiMongodb },
  { id: "postgresql", label: "PostgreSQL", category: "servicios", Icon: SiPostgresql, aliases: ["postgres"] },
  { id: "mysql", label: "MySQL", category: "servicios", Icon: SiMysql },
  { id: "redis", label: "Redis", category: "servicios", Icon: SiRedis },
  { id: "prisma", label: "Prisma", category: "servicios", Icon: SiPrisma },
  { id: "graphql", label: "GraphQL", category: "servicios", Icon: SiGraphql },
  { id: "stackoverflow", label: "Stack Overflow", category: "servicios", Icon: SiStackoverflow },
  { id: "jira", label: "Jira", category: "servicios", Icon: SiJira },
  { id: "trello", label: "Trello", category: "servicios", Icon: SiTrello },
  { id: "asana", label: "Asana", category: "servicios", Icon: SiAsana },
  { id: "clickup", label: "ClickUp", category: "servicios", Icon: SiClickup },
  { id: "miro", label: "Miro", category: "servicios", Icon: SiMiro },
  { id: "godaddy", label: "GoDaddy", category: "servicios", Icon: SiGodaddy },
  { id: "namecheap", label: "Namecheap", category: "servicios", Icon: SiNamecheap },
  { id: "twilio", label: "Twilio", category: "servicios", Icon: TbBrandTwilio },
  { id: "lastpass", label: "LastPass", category: "servicios", Icon: SiLastpass },
  { id: "dashlane", label: "Dashlane", category: "servicios", Icon: SiDashlane },
  { id: "bitwarden", label: "Bitwarden", category: "servicios", Icon: SiBitwarden },
  { id: "1password", label: "1Password", category: "servicios", Icon: Si1Password },
  { id: "stripe", label: "Stripe", category: "servicios", Icon: SiStripe },
  { id: "paypal", label: "PayPal", category: "servicios", Icon: SiPaypal },
  { id: "binance", label: "Binance", category: "servicios", Icon: SiBinance },
  { id: "coinbase", label: "Coinbase", category: "servicios", Icon: SiCoinbase },
  { id: "nubank", label: "Nubank", category: "servicios", Icon: SiNubank },
  { id: "visa", label: "Visa", category: "servicios", Icon: SiVisa },
  { id: "mastercard", label: "Mastercard", category: "servicios", Icon: SiMastercard },
  { id: "amex", label: "American Express", category: "servicios", Icon: SiAmericanexpress, aliases: ["amex"] },
  { id: "mercadopago", label: "Mercado Pago", category: "servicios", Icon: SiMercadopago },
  { id: "shopify", label: "Shopify", category: "servicios", Icon: SiShopify },
  { id: "ifood", label: "iFood", category: "servicios", Icon: SiIfood },
  { id: "airbnb", label: "Airbnb", category: "servicios", Icon: SiAirbnb },
  { id: "booking", label: "Booking.com", category: "servicios", Icon: SiBookingdotcom, aliases: ["booking"] },
  { id: "uber", label: "Uber", category: "servicios", Icon: SiUber },
  { id: "steam", label: "Steam", category: "servicios", Icon: SiSteam },
  { id: "epicgames", label: "Epic Games", category: "servicios", Icon: SiEpicgames, aliases: ["epic"] },
  { id: "playstation", label: "PlayStation", category: "servicios", Icon: SiPlaystation, aliases: ["psn", "play station"] },
  { id: "xbox", label: "Xbox", category: "servicios", Icon: FaXbox },
  { id: "riotgames", label: "Riot Games", category: "servicios", Icon: SiRiotgames, aliases: ["league of legends", "valorant"] },
  { id: "ubisoft", label: "Ubisoft", category: "servicios", Icon: SiUbisoft },
  { id: "gog", label: "GOG.com", category: "servicios", Icon: SiGogdotcom, aliases: ["gog"] },
  { id: "itch", label: "itch.io", category: "servicios", Icon: FaItchIo, aliases: ["itchio"] },
  { id: "roblox", label: "Roblox", category: "servicios", Icon: SiRoblox },
  { id: "fortnite", label: "Fortnite", category: "servicios", Icon: SiFortnite },
  { id: "rockstar", label: "Rockstar Games", category: "servicios", Icon: SiRockstargames, aliases: ["rockstar"] },
  { id: "spotify", label: "Spotify", category: "servicios", Icon: SiSpotify },
  { id: "applemusic", label: "Apple Music", category: "servicios", Icon: SiApplemusic },
  { id: "soundcloud", label: "SoundCloud", category: "servicios", Icon: SiSoundcloud },
  { id: "deezer", label: "Deezer", category: "servicios", Icon: SiDeezer },
  { id: "tidal", label: "Tidal", category: "servicios", Icon: SiTidal },
  { id: "netflix", label: "Netflix", category: "servicios", Icon: SiNetflix },
  { id: "hbo", label: "HBO Max", category: "servicios", Icon: SiHbo, aliases: ["hbo max", "hbomax"] },
  { id: "disneyplus", label: "Disney+", category: "servicios", Icon: TbBrandDisney, aliases: ["disney", "disney plus"] },
  { id: "crunchyroll", label: "Crunchyroll", category: "servicios", Icon: SiCrunchyroll },
  { id: "ghost", label: "Ghost", category: "servicios", Icon: SiGhost },
  { id: "hashnode", label: "Hashnode", category: "servicios", Icon: SiHashnode },
  { id: "devto", label: "Dev.to", category: "servicios", Icon: SiDevdotto },

  // Iconos generales
  { id: "shield", label: "Seguridad", category: "general", Icon: Shield, aliases: ["security", "seguro"] },
  { id: "key", label: "Llave", category: "general", Icon: KeyRound, aliases: ["clave", "password", "contrasena"] },
  { id: "lock", label: "Candado", category: "general", Icon: Lock },
  { id: "vault", label: "Bóveda", category: "general", Icon: Vault, aliases: ["boveda", "caja fuerte"] },
  { id: "mail", label: "Correo", category: "general", Icon: Mail, aliases: ["email", "correo electronico"] },
  { id: "code", label: "Código", category: "general", Icon: Code2, aliases: ["codigo", "programacion"] },
  { id: "terminal", label: "DevOps", category: "general", Icon: Terminal, aliases: ["consola", "devops"] },
  { id: "server", label: "Servidor", category: "general", Icon: Server, aliases: ["servidor", "vps", "hosting"] },
  { id: "database", label: "Base de datos", category: "general", Icon: Database, aliases: ["base de datos", "db"] },
  { id: "cloud", label: "Nube", category: "general", Icon: Cloud, aliases: ["nube"] },
  { id: "globe", label: "Web", category: "general", Icon: Globe, aliases: ["internet", "sitio web"] },
  { id: "network", label: "Red", category: "general", Icon: Wifi, aliases: ["red", "wifi"] },
  { id: "hardware", label: "Hardware", category: "general", Icon: Cpu, aliases: ["hardware", "componentes"] },
  { id: "backup", label: "Respaldos", category: "general", Icon: HardDrive, aliases: ["respaldos", "backup"] },
  { id: "wallet", label: "Finanzas", category: "general", Icon: Wallet, aliases: ["billetera", "finanzas"] },
  { id: "bank", label: "Banco", category: "general", Icon: Landmark, aliases: ["banco", "bancario"] },
  { id: "card", label: "Tarjeta", category: "general", Icon: CreditCard, aliases: ["tarjeta", "credito"] },
  { id: "savings", label: "Ahorro", category: "general", Icon: PiggyBank, aliases: ["ahorro", "ahorros"] },
  { id: "phone", label: "Móvil", category: "general", Icon: Smartphone, aliases: ["movil", "celular", "telefono"] },
  { id: "camera", label: "Media", category: "general", Icon: Camera, aliases: ["camara"] },
  { id: "photos", label: "Fotos", category: "general", Icon: Camera, aliases: ["fotos", "imagenes"] },
  { id: "briefcase", label: "Trabajo", category: "general", Icon: Briefcase, aliases: ["trabajo", "oficina"] },
  { id: "company", label: "Empresa", category: "general", Icon: Building2, aliases: ["empresa", "compania", "organizacion"] },
  { id: "studies", label: "Estudios", category: "general", Icon: GraduationCap, aliases: ["estudios", "universidad", "escuela"] },
  { id: "books", label: "Libros", category: "general", Icon: BookOpen, aliases: ["libros", "lectura"] },
  { id: "games", label: "Juegos", category: "general", Icon: Gamepad2, aliases: ["juegos", "gaming", "videojuegos"] },
  { id: "music", label: "Música", category: "general", Icon: Music, aliases: ["musica"] },
  { id: "podcast", label: "Podcast", category: "general", Icon: Mic, aliases: ["podcast"] },
  { id: "audio", label: "Audio", category: "general", Icon: Headphones, aliases: ["audio", "auriculares"] },
  { id: "cinema", label: "Cine", category: "general", Icon: Film, aliases: ["cine", "peliculas"] },
  { id: "shopping", label: "Compras", category: "general", Icon: ShoppingBag, aliases: ["compras", "tienda"] },
  { id: "store", label: "Local", category: "general", Icon: Store, aliases: ["local", "comercio"] },
  { id: "shipping", label: "Envíos", category: "general", Icon: Truck, aliases: ["envios", "entrega"] },
  { id: "messages", label: "Mensajería", category: "general", Icon: Send, aliases: ["mensajeria"] },
  { id: "news", label: "Noticias", category: "general", Icon: Newspaper, aliases: ["noticias", "prensa"] },
  { id: "health", label: "Salud", category: "general", Icon: HeartPulse, aliases: ["salud", "medico", "hospital"] },
  { id: "sports", label: "Deporte", category: "general", Icon: Dumbbell, aliases: ["deporte", "gimnasio", "fitness"] },
  { id: "food", label: "Comida", category: "general", Icon: Utensils, aliases: ["comida", "restaurante"] },
  { id: "coffee", label: "Café", category: "general", Icon: Coffee, aliases: ["cafe"] },
  { id: "travel", label: "Viajes", category: "general", Icon: Plane, aliases: ["viajes", "vuelo"] },
  { id: "home", label: "Hogar", category: "general", Icon: House, aliases: ["hogar", "casa"] },
  { id: "family", label: "Familia", category: "general", Icon: Users, aliases: ["familia", "equipo"] },
  { id: "personal", label: "Personal", category: "general", Icon: User, aliases: ["personal", "usuario"] },
  { id: "pets", label: "Mascotas", category: "general", Icon: PawPrint, aliases: ["mascotas"] },
  { id: "events", label: "Eventos", category: "general", Icon: Ticket, aliases: ["eventos", "entradas"] },
  { id: "gifts", label: "Regalos", category: "general", Icon: Gift, aliases: ["regalos", "tarjetas"] },
  { id: "premium", label: "Premium", category: "general", Icon: Crown, aliases: ["premium", "suscripcion"] },
  { id: "projects", label: "Proyectos", category: "general", Icon: Rocket, aliases: ["proyectos"] },
  { id: "design", label: "Diseño", category: "general", Icon: Palette, aliases: ["diseno", "arte"] },
  { id: "tools", label: "Herramientas", category: "general", Icon: Wrench, aliases: ["herramientas", "utilidades"] },
  { id: "legal", label: "Legal", category: "general", Icon: Scale, aliases: ["legal", "abogado", "tramites"] },
  { id: "identity", label: "Identidad", category: "general", Icon: ScanFace, aliases: ["identidad", "documentos"] },
  { id: "private", label: "Privado", category: "general", Icon: FolderLock, aliases: ["privado", "secreto"] },
  { id: "favorites", label: "Favoritos", category: "general", Icon: Heart, aliases: ["favoritos", "corazon"] },
  { id: "starred", label: "Destacados", category: "general", Icon: Star, aliases: ["destacados", "estrella"] },
  { id: "alerts", label: "Alertas", category: "general", Icon: Bell, aliases: ["alertas", "notificaciones"] },
  { id: "reminders", label: "Recordatorios", category: "general", Icon: Clock, aliases: ["recordatorios", "horarios"] },
  { id: "location", label: "Ubicación", category: "general", Icon: MapPin, aliases: ["ubicacion", "direccion"] },
  { id: "energy", label: "Energía", category: "general", Icon: Zap, aliases: ["energia", "electricidad"] },
  { id: "explore", label: "Explorar", category: "general", Icon: Compass, aliases: ["explorar", "mapas"] },
  { id: "achievements", label: "Logros", category: "general", Icon: Trophy, aliases: ["logros", "premios"] },
  { id: "awards", label: "Certificaciones", category: "general", Icon: Award, aliases: ["certificaciones", "certificados"] },
  { id: "fingerprint", label: "Biometría", category: "general", Icon: Fingerprint, aliases: ["biometria", "huella"] },
  { id: "library", label: "Biblioteca", category: "general", Icon: Library, aliases: ["biblioteca"] },
];

export const COLOR_OPTIONS: ColorOption[] = [
  {
    id: "amber",
    label: "Ámbar",
    hex: "#f59e0b",
    swatchClass: "bg-amber-500",
    textClass: "text-amber-400",
    badgeClass: "bg-amber-500/10 text-amber-300",
    borderHoverClass: "hover:border-amber-500/40",
  },
  {
    id: "emerald",
    label: "Esmeralda",
    hex: "#10b981",
    swatchClass: "bg-emerald-500",
    textClass: "text-emerald-400",
    badgeClass: "bg-emerald-500/10 text-emerald-300",
    borderHoverClass: "hover:border-emerald-500/40",
  },
  {
    id: "sky",
    label: "Azul",
    hex: "#0ea5e9",
    swatchClass: "bg-sky-500",
    textClass: "text-sky-400",
    badgeClass: "bg-sky-500/10 text-sky-300",
    borderHoverClass: "hover:border-sky-500/40",
  },
  {
    id: "violet",
    label: "Violeta",
    hex: "#8b5cf6",
    swatchClass: "bg-violet-500",
    textClass: "text-violet-400",
    badgeClass: "bg-violet-500/10 text-violet-300",
    borderHoverClass: "hover:border-violet-500/40",
  },
  {
    id: "rose",
    label: "Rosa",
    hex: "#f43f5e",
    swatchClass: "bg-rose-500",
    textClass: "text-rose-400",
    badgeClass: "bg-rose-500/10 text-rose-300",
    borderHoverClass: "hover:border-rose-500/40",
  },
  {
    id: "cyan",
    label: "Cian",
    hex: "#06b6d4",
    swatchClass: "bg-cyan-500",
    textClass: "text-cyan-400",
    badgeClass: "bg-cyan-500/10 text-cyan-300",
    borderHoverClass: "hover:border-cyan-500/40",
  },
  {
    id: "orange",
    label: "Naranja",
    hex: "#f97316",
    swatchClass: "bg-orange-500",
    textClass: "text-orange-400",
    badgeClass: "bg-orange-500/10 text-orange-300",
    borderHoverClass: "hover:border-orange-500/40",
  },
  {
    id: "lime",
    label: "Lima",
    hex: "#84cc16",
    swatchClass: "bg-lime-500",
    textClass: "text-lime-400",
    badgeClass: "bg-lime-500/10 text-lime-300",
    borderHoverClass: "hover:border-lime-500/40",
  },
];

const normalizeText = (value: string): string =>
  value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, " ")
    .trim();

const compactText = (value: string): string => normalizeText(value).replace(/\s+/g, "");

interface IconMatchEntry {
  option: IconOption;
  keys: string[];
}

const ICON_MATCH_INDEX: IconMatchEntry[] = ICON_OPTIONS.map((option) => ({
  option,
  keys: [option.id, option.label, ...(option.aliases ?? [])]
    .map(compactText)
    .filter((key) => key.length > 0),
}));

export const getOtpIconOption = (id: string): IconOption | undefined => {
  const normalized = id.trim().toLowerCase();
  return ICON_OPTIONS.find((item) => item.id === normalized);
};

export const findIconOptionByText = (text: string): IconOption | undefined => {
  const spaced = normalizeText(text);
  if (!spaced) {
    return undefined;
  }

  const joined = spaced.replace(/\s+/g, "");
  const tokens = spaced.split(" ");
  let best: { option: IconOption; score: number } | undefined;

  for (const entry of ICON_MATCH_INDEX) {
    const brandBonus = entry.option.category === "general" ? 0 : 50;
    for (const key of entry.keys) {
      let score = 0;
      if (joined === key) {
        score = 2000 + key.length + brandBonus;
      } else if (tokens.includes(key)) {
        score = 1000 + key.length + brandBonus;
      } else if (key.length >= 5 && joined.includes(key)) {
        score = key.length * 10;
      }

      if (score > 0 && (!best || score > best.score)) {
        best = { option: entry.option, score };
      }
    }
  }

  return best?.option;
};

export const getOtpIcon = (id: string): OtpIconComponent =>
  getOtpIconOption(id)?.Icon ?? Shield;

export const resolveOtpIcon = (iconId: string, hint?: string): OtpIconComponent => {
  const direct = getOtpIconOption(iconId);
  const inferred = hint ? findIconOptionByText(hint) : undefined;

  if (!direct || direct.id === "shield") {
    return inferred?.Icon ?? direct?.Icon ?? Shield;
  }

  if (direct.category !== "general") {
    return direct.Icon;
  }

  if (inferred && inferred.category !== "general") {
    return inferred.Icon;
  }

  return direct.Icon;
};

export const getOtpColorTheme = (id: string): ColorOption => {
  const match = COLOR_OPTIONS.find((item) => item.id === id);
  return match ?? COLOR_OPTIONS[0];
};
