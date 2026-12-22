import Foundation
import Vision
import CoreImage
let ctx = CIContext()
for p in CommandLine.arguments.dropFirst() {
  let im = CIImage(contentsOf: URL(fileURLWithPath: p + ".png"))!
  let h = VNImageRequestHandler(ciImage: im, options: [:]); let r = VNGenerateForegroundInstanceMaskRequest(); try h.perform([r])
  guard let o = r.results?.first else { print(p, "ingen"); continue }
  // den største forekomst er Oscar
  let buf = o.instanceMask; CVPixelBufferLockBaseAddress(buf, .readOnly); let w = CVPixelBufferGetWidth(buf), hh = CVPixelBufferGetHeight(buf), rb = CVPixelBufferGetBytesPerRow(buf); let b = CVPixelBufferGetBaseAddress(buf)!.assumingMemoryBound(to: UInt8.self)
  var n = [Int](repeating: 0, count: 256); for y in 0..<hh { for x in 0..<w { n[Int(b[y*rb+x])] += 1 } }; CVPixelBufferUnlockBaseAddress(buf, .readOnly)
  let k = (1..<256).max { n[$0] < n[$1] }!
  let m = try o.generateScaledMaskForImage(forInstances: IndexSet(integer: k), from: h)
  let mask = CIImage(cvPixelBuffer: m)
  let out = im.applyingFilter("CIBlendWithMask", parameters: ["inputMaskImage": mask, "inputBackgroundImage": CIImage(color: .clear).cropped(to: im.extent)])
  try ctx.writePNGRepresentation(of: out, to: URL(fileURLWithPath: p + "-fri.png"), format: .RGBA8, colorSpace: CGColorSpace(name: CGColorSpace.sRGB)!)
  print(p, "antal", o.allInstances.count, n[1...6])
}
