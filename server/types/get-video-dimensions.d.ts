declare module 'get-video-dimensions' {
  export function getVideoDimensions(file: string): Promise<{ width: number; height: number }>;
}