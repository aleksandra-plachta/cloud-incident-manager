output "control_plane_ip" {
  description = "Public IP of the control plane, for SSH"
  value       = aws_instance.control_plane.public_ip
}

output "workers" {
  description = "Public IP and Kubernetes node name of each worker"
  value = {
    for worker in aws_instance.worker : worker.tags["Name"] => {
      public_ip = worker.public_ip
      node_name = split(".", worker.private_dns)[0]
    }
  }
}

output "application_urls" {
  description = "Where the app opens once it is deployed"
  value       = [for worker in aws_instance.worker : "http://${worker.public_ip}:31020"]
}
