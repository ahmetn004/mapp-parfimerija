// Metro resolves image imports to asset ids (see ImageSrc in catalog.ts).
declare module "*.jpg" {
  const asset: number;
  export default asset;
}
declare module "*.jpeg" {
  const asset: number;
  export default asset;
}
declare module "*.png" {
  const asset: number;
  export default asset;
}
declare module "*.webp" {
  const asset: number;
  export default asset;
}
