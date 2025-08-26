import { S3Client } from "@aws-sdk/client-s3";
import { Upload } from "@aws-sdk/lib-storage";
import fs from "fs";
import path from "path";
import mime from "mime-types";
import dotenv from "dotenv";
dotenv.config();

const s3Client = new S3Client({
  region: process.env.AWS_REGION || "us-east-2",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID || "",
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY || "",
  },
});

console.log("AWS KEY:", process.env.AWS_ACCESS_KEY_ID?.slice(0, 5));
console.log("AWS BUCKET:", process.env.AWS_BUCKET_NAME);

export async function uploadToS3(
  filePath: string,
  key: string
): Promise<string> {
  try {
    const fileStream = fs.createReadStream(filePath);
    const bucketName = process.env.AWS_BUCKET_NAME;

    if (!bucketName) {
      throw new Error("AWS_BUCKET_NAME not set in .env");
    }

    const contentType = mime.lookup(path.extname(filePath)) || "application/octet-stream";

    const upload = new Upload({
      client: s3Client,
      params: {
        Bucket: bucketName,
        Key: key,
        Body: fileStream,
        ContentType: contentType,
        // ✅ no ACL here
      },
    });

    await upload.done();

    return `https://${bucketName}.s3.${process.env.AWS_REGION}.amazonaws.com/${key}`;
  } catch (err) {
    console.error("❌ S3 upload failed:", err);
    throw err;
  }
}
