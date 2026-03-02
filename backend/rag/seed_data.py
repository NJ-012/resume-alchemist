import json
import uuid
from indexer import index_jds

INDUSTRIES = ["full_stack", "data_science", "cybersecurity", "ai_ml", "ux_design", "devops"]

def generate_mock_jds():
    documents = []
    metadatas = []
    ids = []
    
    industry_data = {
        "full_stack": {
            "keywords": ["React", "Node.js", "TypeScript", "Next.js", "PostgreSQL", "Docker", "AWS"],
            "salary_range": [90, 150],
            "desc": "Looking for a versatile Full Stack Developer to build scalable web applications using React and Node.js. Must be proficient in TypeScript and database design."
        },
        "data_science": {
            "keywords": ["Python", "Pandas", "Scikit-Learn", "SQL", "Tableau", "Machine Learning", "Statistics"],
            "salary_range": [100, 160],
            "desc": "Seeking a Data Scientist to analyze complex datasets and build predictive models using Python, Pandas, and Scikit-Learn. Strong SQL skills required."
        },
        "cybersecurity": {
            "keywords": ["Networking", "Firewalls", "SIEM", "Penetration Testing", "Security Operations", "Incident Response"],
            "salary_range": [95, 155],
            "desc": "Cybersecurity Analyst needed to monitor network traffic, manage firewalls, and respond to security incidents. Experience with SIEM tools and penetration testing is a plus."
        },
        "ai_ml": {
            "keywords": ["PyTorch", "TensorFlow", "Deep Learning", "NLP", "Computer Vision", "Python", "CUDA"],
            "salary_range": [120, 190],
            "desc": "Join our AI/ML team to develop cutting-edge deep learning models using PyTorch and TensorFlow. Expertise in NLP or Computer Vision is highly desired."
        },
        "ux_design": {
            "keywords": ["Figma", "Wireframing", "Prototyping", "User Research", "UI/UX", "Adobe Creative Suite"],
            "salary_range": [80, 140],
            "desc": "Creative UX Designer needed to craft intuitive and engaging user experiences. Must be highly skilled in Figma, wireframing, and conducting user research."
        },
        "devops": {
            "keywords": ["Kubernetes", "Docker", "CI/CD", "Terraform", "AWS", "Linux", "Ansible"],
            "salary_range": [110, 170],
            "desc": "DevOps Engineer required to manage cloud infrastructure, implement CI/CD pipelines, and deploy containerized applications using Kubernetes and Docker."
        }
    }

    for industry in INDUSTRIES:
        data = industry_data[industry]
        for i in range(15):
            doc = f"{data['desc']} Ref: {i}. We value strong communication and problem-solving skills."
            # Vary attributes slightly for realism
            var_low = data["salary_range"][0] - (i % 5)*2
            var_high = data["salary_range"][1] + (i % 5)*5
            
            documents.append(doc)
            metadatas.append({
                "industry": industry,
                "top_keywords": ",".join(data["keywords"]),
                "salary_low": var_low,
                "salary_high": var_high
            })
            ids.append(str(uuid.uuid4()))
            
    return documents, metadatas, ids

if __name__ == "__main__":
    docs, metas, _ids = generate_mock_jds()
    index_jds(docs, metas, _ids)
    print("Seeding complete.")
