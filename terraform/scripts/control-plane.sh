# Runs after node-setup.sh, on the control plane only.

# This range matches the default pod network in the Calico manifest.
kubeadm init --pod-network-cidr=192.168.0.0/16

# Give the ubuntu user access to the cluster.
install -d -o ubuntu -g ubuntu /home/ubuntu/.kube
install -m 600 -o ubuntu -g ubuntu /etc/kubernetes/admin.conf /home/ubuntu/.kube/config

# Nodes stay NotReady until a network plugin is installed.
export KUBECONFIG=/etc/kubernetes/admin.conf
kubectl apply -f https://raw.githubusercontent.com/projectcalico/calico/v3.25.0/manifests/calico.yaml
kubectl wait --for=condition=Ready nodes --all --timeout=300s

echo "Control plane ready. Get the join command with: sudo kubeadm token create --print-join-command"
