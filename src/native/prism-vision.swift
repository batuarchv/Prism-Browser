// prism-vision (0.70): on-device picture labels for Prism's reference archive, with Apple's Vision framework.
// Usage: prism-vision <image path>   (or --status)
// Prints one line of JSON: {"labels":[{"t":"poster","c":0.82},…],"text":"…","print":"<base64 Float32>","count":768,
//  "focus":{"x":0.5,"y":0.4},"aesthetic":0.31,"utility":false}  (focus: where the eye goes, from the top left, for
//  cropping grid tiles; aesthetic −1…1 and utility (screenshots, receipts, documents) from macOS 15, since 0.71)
// Nothing leaves the Mac: Vision runs locally and the helper has no network code.
// Build: xcrun swiftc -O -target arm64-apple-macos14.0 src/native/prism-vision.swift -o src/native/prism-vision
import Foundation
import Vision
import ImageIO

@main
struct PrismVision {
 static func send(_ value: [String: Any]) {
  if let data = try? JSONSerialization.data(withJSONObject: value), let text = String(data: data, encoding: .utf8) { print(text) }
 }
 static func main() async {
  let args = CommandLine.arguments
  if args.count > 1 && args[1] == "--status" { send(["available": true]); return }
  guard args.count > 1 else { send(["error": "No image given."]); return }
  let url = URL(fileURLWithPath: args[1])
  guard let source = CGImageSourceCreateWithURL(url as CFURL, nil) else { send(["error": "Can't read this image."]); return }
  // A picture up to 1600 px on its long side is plenty for labels, text and the feature print.
  let options: [CFString: Any] = [kCGImageSourceCreateThumbnailFromImageAlways: true, kCGImageSourceThumbnailMaxPixelSize: 1600, kCGImageSourceCreateThumbnailWithTransform: true]
  guard let image = CGImageSourceCreateThumbnailAtIndex(source, 0, options as CFDictionary) else { send(["error": "Can't decode this image."]); return }
  let classify = VNClassifyImageRequest()
  let text = VNRecognizeTextRequest()
  text.recognitionLevel = .accurate
  text.usesLanguageCorrection = true
  text.automaticallyDetectsLanguage = true
  let feature = VNGenerateImageFeaturePrintRequest()
  let saliency = VNGenerateAttentionBasedSaliencyImageRequest()
  let handler = VNImageRequestHandler(cgImage: image, options: [:])
  do { try handler.perform([classify, text, feature, saliency]) } catch { send(["error": "Vision couldn't read this image."]); return }
  var out: [String: Any] = [:]
  // Labels Vision is reasonably sure of, most likely first.
  let labels = (classify.results ?? []).filter { $0.confidence >= 0.12 }.prefix(16).map { ["t": $0.identifier, "c": Double(round($0.confidence * 100) / 100)] as [String: Any] }
  out["labels"] = Array(labels)
  let lines = (text.results ?? []).compactMap { $0.topCandidates(1).first?.string }
  out["text"] = String(lines.joined(separator: " ").prefix(600))
  if let fp = feature.results?.first, fp.elementType == .float {
   out["print"] = fp.data.base64EncodedString()
   out["count"] = fp.elementCount
  }
  // Where the eye goes: the middle of the salient areas, measured from the top left (Vision measures from the bottom).
  if let salient = saliency.results?.first?.salientObjects, !salient.isEmpty {
   let box = salient.map { $0.boundingBox }.reduce(salient[0].boundingBox) { $0.union($1) }
   out["focus"] = ["x": Double(round(box.midX * 1000) / 1000), "y": Double(round((1 - box.midY) * 1000) / 1000)]
  }
  // How striking the picture is, and whether it is a utility picture (screenshot, receipt, document): those stay out of
  // vibe groups.
  if #available(macOS 15.0, *) {
   if let scores = try? await CalculateImageAestheticsScoresRequest().perform(on: image) {
    out["aesthetic"] = Double(round(Double(scores.overallScore) * 1000) / 1000)
    out["utility"] = scores.isUtility
   }
  }
  send(out)
 }
}
